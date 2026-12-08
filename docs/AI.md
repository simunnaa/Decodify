# Decodify Ask AI: Gemini setup

The active expedition guide uses **Google Gemini by default** through the game's server-side `/api/guide` route. No extra SDK is needed. The game remains playable and supplies local hints without an API key.

## Enable Gemini

1. Create or view your Gemini API key in [Google AI Studio](https://aistudio.google.com/apikey). Google's [key setup guide](https://ai.google.dev/gemini-api/docs/api-key) explains account / project setup if needed.
2. Copy the root `.env.example` file to `.env.local`, in the same directory as `package.json`.
3. Paste your key after `GEMINI_API_KEY=`. Leave the other defaults unchanged:

```dotenv
AI_PROVIDER=gemini
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```

4. Restart `npm run dev` or `npm run preview` so the server reads the new file.
5. Start a stage and press **H** or click **Ask AI [H]**. A local hint appears immediately. An accepted live reply replaces it with a hint labelled **Expedition AI**.

Copy commands, if preferred:

```sh
# macOS / Linux
cp .env.example .env.local
```

```powershell
# Windows PowerShell
Copy-Item .env.example .env.local
```

The default model is [Gemini 3.5 Flash-Lite](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite). Change `GEMINI_MODEL` only when you want another Gemini model available to your project. `AI_MODEL` does not override the Gemini model.

## How hints work

The player requests a hint; the game never waits for an AI response in its update loop. `src/systems/DeathHotspots.ts` immediately chooses a local suggestion from current terrain, objectives, and recorded danger zones. It then posts a small anonymous snapshot and two legal candidate moves to `/api/guide`.

`scripts/expedition-guide.ts` reads the private environment settings and calls Gemini's native REST API. The model returns a move choice and a short explanation. The server validates the choice and text before returning an answer to the browser. `src/scenes/HudScene.ts` displays the suggestion in its upper panel, separately from the Ask AI button and touch controls.

The browser does not receive the API key. The configured key is not part of the production JavaScript bundle. Keep it in `.env.local` or an equivalent server environment variable, never in `src/` or a `VITE_` variable. `.env.local` is ignored by Git; `.env.example` must remain an empty template.

## Offline behavior and verification

Local hints remain available when no key is set, the provider is unavailable, the request is rate-limited, or its response is malformed. Upstream calls time out after **3.8 seconds**; browser requests after **4.5 seconds**. The server allows at most one provider request every **four seconds**, and the client also spaces requests. Keep moving while the request runs.

- **Field guide** / **Frequent fall zone** identifies local guidance.
- **Expedition AI** identifies an accepted model response. A local hint by itself does not establish live Gemini connectivity.
- To demonstrate fallback, run without a key or with the provider unavailable, request a hint, and continue playing.
- To demonstrate live Gemini, configure your own valid key, restart the server, request a hint, and confirm the Expedition AI label. No live authenticated response can be verified without a configured key.

`npm run dev` and `npm run preview` both register the route. A static host serving only `dist/` cannot read server secrets or run this route; it still supplies local hints. For live AI on a static deployment, deploy a compatible server endpoint separately and keep its key private.

## Troubleshooting

| Symptom                                                | What to check                                                                                                                                       |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Only local hints appear                                | Verify `.env.local` is beside `package.json`, `GEMINI_API_KEY` is filled, and the server was restarted.                                             |
| The key works elsewhere but this game still falls back | Keep `AI_PROVIDER=gemini`; confirm `GEMINI_MODEL` is available to the key's project. Check project permissions, quota, or rate limits in AI Studio. |
| A new request produces no new reply immediately        | Wait at least five seconds between requests; both client and server apply short request limits.                                                     |
| Local guidance appears on a static deployment          | The static host needs a separate server implementation of `/api/guide` for live responses.                                                          |
| The old xAI / Groq configuration is selected           | Set `AI_PROVIDER=gemini` explicitly and fill `GEMINI_API_KEY`; other providers' keys are not used in Gemini mode.                                   |

## Optional providers and environment contract

| Provider         | Select with          | Key variable     | Model variable |
| ---------------- | -------------------- | ---------------- | -------------- |
| Gemini (default) | `AI_PROVIDER=gemini` | `GEMINI_API_KEY` | `GEMINI_MODEL` |
| Groq             | `AI_PROVIDER=groq`   | `GROQ_API_KEY`   | `AI_MODEL`     |
| xAI              | `AI_PROVIDER=xai`    | `XAI_API_KEY`    | `AI_MODEL`     |

An explicit provider uses only its corresponding key. With `AI_PROVIDER` omitted, selection uses a Gemini key first, then an xAI key, then a Groq key. No configured key means local guidance only. The optional alternatives in `.env.example` are commented out so a new setup needs only the Gemini key.

## Starter extension helpers

`src/ai/client.ts` retains the starter's optional `ask`, `askJson`, and `askLines` helpers. They do **not** power the active Ask AI button, and their `VITE_AI_*` settings are not needed for Gemini setup. The active integration lives in `scripts/expedition-guide.ts`, `src/systems/DeathHotspots.ts`, and `vite.config.ts`.

If adding another AI feature, preserve the competition's fallback rule: gameplay must continue without credentials or a working model. Validate model output before using it, and keep provider secrets behind the server route.
