import { Readable } from 'node:stream';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { afterEach, expect, it, vi } from 'vitest';
import type { Connect, ViteDevServer } from 'vite';
import { expeditionGuide } from '../../scripts/expedition-guide';

const snapshot = {
  stage: 'forge',
  tile: 23,
  lives: 2,
  seconds: 18,
  coins: 4,
  hints: ['Collect the ceiling key.', 'Flip above the shots.'],
};

interface RequestOptions {
  body?: unknown;
  rawBody?: string;
  method?: string;
  url?: string;
}

/** Reuse one handler when exercising the route's actual request throttling. */
function guideHandler(env: Record<string, string>, preview = false) {
  const plugin = expeditionGuide(env);
  let handler!: Connect.NextHandleFunction;
  const server = {
    middlewares: {
      use(fn: Connect.NextHandleFunction) {
        handler = fn;
      },
    },
  } as unknown as ViteDevServer;
  const configure = preview ? plugin.configurePreviewServer : plugin.configureServer;
  if (typeof configure === 'function') Reflect.apply(configure, {}, [server]);
  return async (options: RequestOptions = {}) => {
    const encoded =
      options.rawBody ?? JSON.stringify(options.body === undefined ? snapshot : options.body);
    const req = Object.assign(Readable.from([encoded]), {
      url: options.url ?? '/api/guide',
      method: options.method ?? 'POST',
    }) as IncomingMessage;
    let output = '';
    const headers: Record<string, unknown> = {};
    const res = {
      setHeader(name: string, value: unknown) {
        headers[name.toLowerCase()] = value;
      },
      end(body: string) {
        output = body;
      },
    } as unknown as ServerResponse;
    const next = vi.fn();
    await handler(req, res, next);
    return {
      json: output ? JSON.parse(output) : undefined,
      raw: output,
      headers,
      nextCalled: next.mock.calls.length > 0,
    };
  };
}

async function request(env: Record<string, string>, options?: RequestOptions) {
  return (await guideHandler(env)(options)).json;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('serves offline guidance without making a provider call', async () => {
  const provider = vi.fn();
  vi.stubGlobal('fetch', provider);
  expect(await request({})).toEqual({ offline: true });
  expect(provider).not.toHaveBeenCalled();
});

it('returns a validated move and explanation from a compatible model', async () => {
  const reply = JSON.stringify({ choice: 1, reason: 'You can cross above the patrol.' });
  const provider = vi
    .fn()
    .mockResolvedValue(Response.json({ choices: [{ message: { content: reply } }] }));
  vi.stubGlobal('fetch', provider);
  expect(await request({ XAI_API_KEY: 'fixture' })).toEqual(JSON.parse(reply));
  expect(provider.mock.calls[0][0]).toBe('https://api.x.ai/v1/chat/completions');
});

it('falls back when the provider invents a move', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json({
        choices: [{ message: { content: '{"choice":9,"reason":"Fly"}' } }],
      }),
    ),
  );
  expect(await request({ AI_PROVIDER: 'groq', GROQ_API_KEY: 'fixture' })).toEqual({
    offline: true,
  });
});

it('passes unrelated routes to Vite and rejects non-POST guide calls without a provider call', async () => {
  const provider = vi.fn();
  vi.stubGlobal('fetch', provider);
  const handler = guideHandler({ AI_PROVIDER: 'groq', GROQ_API_KEY: 'fixture' });
  expect(await handler({ url: '/api/something-else' })).toMatchObject({
    nextCalled: true,
    raw: '',
  });
  expect((await handler({ method: 'GET' })).json).toEqual({ offline: true });
  expect(provider).not.toHaveBeenCalled();
});

it.each([
  { label: 'malformed JSON', options: { rawBody: '{' } },
  { label: 'invalid stage', options: { body: { ...snapshot, stage: 'invented' } } },
  { label: 'missing legal moves', options: { body: { ...snapshot, hints: ['Only one'] } } },
  { label: 'nonnumeric state', options: { body: { ...snapshot, lives: 'three' } } },
  { label: 'oversized payload', options: { rawBody: 'x'.repeat(1700) } },
])('keeps the local fallback for $label without calling the model', async ({ options }) => {
  const provider = vi.fn();
  vi.stubGlobal('fetch', provider);
  expect(await request({ AI_PROVIDER: 'groq', GROQ_API_KEY: 'fixture' }, options)).toEqual({
    offline: true,
  });
  expect(provider).not.toHaveBeenCalled();
});

const geminiKey = 'gemini-test-fixture';
const geminiAnswer = { choice: 1, reason: 'The ceiling avoids the patrol below.' };
function geminiReply(answer: unknown = geminiAnswer) {
  return {
    candidates: [
      {
        finishReason: 'STOP',
        content: { parts: [{ text: JSON.stringify(answer) }] },
      },
    ],
  };
}

it('uses native Gemini with a server-only header and a structured snapshot by default', async () => {
  const provider = vi.fn().mockResolvedValue(Response.json(geminiReply()));
  vi.stubGlobal('fetch', provider);
  const response = await guideHandler({
    GEMINI_API_KEY: geminiKey,
    XAI_API_KEY: 'xai-fixture',
    GROQ_API_KEY: 'groq-fixture',
    AI_MODEL: 'grok-legacy-model',
  })({ body: { ...snapshot, deaths: 3, apiKey: 'browser-input-must-not-be-forwarded' } });
  expect(response.json).toEqual(geminiAnswer);
  expect(response.headers['content-type']).toBe('application/json');
  const [url, options] = provider.mock.calls[0] as [string, RequestInit];
  expect(url).toBe(
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
  );
  expect(options.method).toBe('POST');
  const headers = new Headers(options.headers);
  expect(headers.get('x-goog-api-key')).toBe(geminiKey);
  expect(headers.get('authorization')).toBeNull();
  expect(headers.get('content-type')).toBe('application/json');
  expect(options.signal).toBeInstanceOf(AbortSignal);
  const body = JSON.parse(String(options.body));
  expect(body.systemInstruction.parts[0].text).toEqual(expect.any(String));
  expect(body.contents[0].role).toBe('user');
  expect(JSON.parse(body.contents[0].parts[0].text)).toEqual({
    stage: snapshot.stage,
    tile: snapshot.tile,
    lives: snapshot.lives,
    seconds: snapshot.seconds,
    coins: snapshot.coins,
    moves: snapshot.hints,
    recordedDeathsInZone: 3,
  });
  expect(body.generationConfig).toMatchObject({
    maxOutputTokens: 256,
    responseFormat: {
      text: {
        mimeType: 'APPLICATION_JSON',
        schema: {
          type: 'object',
          properties: {
            choice: { type: 'integer', enum: [0, 1] },
            reason: { type: 'string', description: expect.stringContaining('88') },
          },
          required: ['choice', 'reason'],
          additionalProperties: false,
        },
      },
    },
  });
  expect(url + String(options.body) + response.raw).not.toContain(geminiKey);
  expect(String(options.body)).not.toContain('browser-input-must-not-be-forwarded');
});

it('normalizes the Gemini provider and uses GEMINI_MODEL instead of the legacy AI_MODEL', async () => {
  const provider = vi.fn().mockResolvedValue(Response.json(geminiReply()));
  vi.stubGlobal('fetch', provider);
  expect(
    await request({
      AI_PROVIDER: ' GeMiNi ',
      GEMINI_API_KEY: geminiKey,
      GEMINI_MODEL: 'gemini-custom-preview',
      AI_MODEL: 'legacy-provider-model',
    }),
  ).toEqual(geminiAnswer);
  expect(provider.mock.calls[0][0]).toBe(
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-custom-preview:generateContent',
  );
});

it('joins Gemini text parts, ignores thought parts, and trims the displayed reason', async () => {
  const provider = vi.fn().mockResolvedValue(
    Response.json({
      candidates: [
        {
          finishReason: 'STOP',
          content: {
            parts: [
              { thought: true, text: 'This private reasoning is not the answer.' },
              { text: '{"choice":1,' },
              { text: '"reason":"  Use the ceiling route.  "}' },
            ],
          },
        },
      ],
    }),
  );
  vi.stubGlobal('fetch', provider);
  expect(await request({ GEMINI_API_KEY: geminiKey })).toEqual({
    choice: 1,
    reason: 'Use the ceiling route.',
  });
});

it.each([
  {
    label: 'blocked prompt',
    payload: { ...geminiReply(), promptFeedback: { blockReason: 'SAFETY' } },
  },
  {
    label: 'truncated candidate',
    payload: { candidates: [{ ...geminiReply().candidates[0], finishReason: 'MAX_TOKENS' }] },
  },
  { label: 'missing candidate', payload: {} },
  {
    label: 'non-JSON answer',
    payload: { candidates: [{ content: { parts: [{ text: 'Jump now!' }] } }] },
  },
  { label: 'invented move', payload: geminiReply({ choice: 8, reason: 'Fly over everything.' }) },
  { label: 'blank reason', payload: geminiReply({ choice: 0, reason: '   ' }) },
  { label: 'oversized reason', payload: geminiReply({ choice: 0, reason: 'x'.repeat(89) }) },
])('keeps the local fallback for a Gemini $label', async ({ payload }) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(payload)));
  expect(await request({ GEMINI_API_KEY: geminiKey })).toEqual({ offline: true });
});

it('falls back on Gemini quota errors without exposing the provider error or key', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json(
        {
          error: { message: `Quota unavailable for ${geminiKey}` },
        },
        { status: 429 },
      ),
    ),
  );
  expect(await request({ GEMINI_API_KEY: geminiKey })).toEqual({ offline: true });
});

it.each([
  new TypeError('Network unavailable'),
  new DOMException('Provider timed out', 'TimeoutError'),
])('falls back if the Gemini request fails: %s', async (error) => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(error));
  expect(await request({ GEMINI_API_KEY: geminiKey })).toEqual({ offline: true });
});

it.each<Record<string, string>>([
  { AI_PROVIDER: 'gemini', XAI_API_KEY: 'xai-fixture' },
  { AI_PROVIDER: 'groq', GEMINI_API_KEY: geminiKey },
  { AI_PROVIDER: 'unsupported', GEMINI_API_KEY: geminiKey },
])(
  'does not borrow keys for an unavailable or unsupported selected provider: $AI_PROVIDER',
  async (env) => {
    const provider = vi.fn();
    vi.stubGlobal('fetch', provider);
    expect(await request(env)).toEqual({ offline: true });
    expect(provider).not.toHaveBeenCalled();
  },
);

it('retains explicit Groq selection even when a Gemini key is also available', async () => {
  const provider = vi.fn().mockResolvedValue(
    Response.json({
      choices: [{ message: { content: JSON.stringify(geminiAnswer) } }],
    }),
  );
  vi.stubGlobal('fetch', provider);
  expect(
    await request({
      AI_PROVIDER: 'groq',
      GROQ_API_KEY: 'groq-fixture',
      GEMINI_API_KEY: geminiKey,
      AI_MODEL: 'groq-custom',
    }),
  ).toEqual(geminiAnswer);
  const [url, options] = provider.mock.calls[0] as [string, RequestInit];
  expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
  expect(new Headers(options.headers).get('authorization')).toBe('Bearer groq-fixture');
  expect(new Headers(options.headers).get('x-goog-api-key')).toBeNull();
  expect(JSON.parse(String(options.body)).model).toBe('groq-custom');
});

it('rate-limits repeated Gemini requests on the same route and recovers after four seconds', async () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(10_000);
  const provider = vi.fn().mockImplementation(async () => Response.json(geminiReply()));
  vi.stubGlobal('fetch', provider);
  const handler = guideHandler({ GEMINI_API_KEY: geminiKey });
  expect((await handler()).json).toEqual(geminiAnswer);
  expect((await handler()).json).toEqual({ offline: true });
  expect(provider).toHaveBeenCalledTimes(1);
  clock.mockReturnValue(14_001);
  expect((await handler()).json).toEqual(geminiAnswer);
  expect(provider).toHaveBeenCalledTimes(2);
});

it('registers the Gemini route for production preview as well as development', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(geminiReply())));
  expect((await guideHandler({ GEMINI_API_KEY: geminiKey }, true)()).json).toEqual(geminiAnswer);
});
