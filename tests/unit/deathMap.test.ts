import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { expect, it, vi } from 'vitest';
import type { Connect, ViteDevServer } from 'vite';
import { deathMap } from '../../scripts/death-map';

function server() {
  let route!: Connect.NextHandleFunction;
  const plugin = deathMap();
  Reflect.apply(plugin.configureServer as Function, {}, [
    {
      middlewares: {
        use(fn: Connect.NextHandleFunction) {
          route = fn;
        },
      },
    } as unknown as ViteDevServer,
  ]);
  return async (method: string, level: string, bucket?: number) => {
    const req = Object.assign(
      Readable.from(bucket === undefined ? [] : [JSON.stringify({ bucket })]),
      { url: '/api/deaths/' + level, method },
    ) as IncomingMessage;
    let result = '';
    const res = {
      setHeader() {},
      end(s: string) {
        result = s;
      },
    } as unknown as ServerResponse;
    await route(req, res, () => {});
    return JSON.parse(result);
  };
}
it('shares counts by stage and zone and reloads them after a restart', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'decodify-test-'));
  vi.stubEnv('DECODIFY_DEATH_FILE', join(dir, 'counts.json'));
  try {
    const first = server();
    await first('POST', '1-2', 3);
    await first('POST', '1-2', 3);
    await first('POST', '1-2', 5);
    expect(await server()('GET', '1-2')).toEqual({ '3': 2, '5': 1 });
    expect(await first('GET', '1-3')).toEqual({});
    await first('POST', '1-2', -1);
    expect(await first('GET', '1-2')).toEqual({ '3': 2, '5': 1 });
  } finally {
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true });
  }
});
