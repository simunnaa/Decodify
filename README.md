# Decodify

A five-stage Phaser 3 and TypeScript platformer based on Forkship's Decodify starter for the Decode December preliminary hackathon. The original two stages lead into a timed jungle crossing, a gravity puzzle on Mars, and a three-hit dragon duel.

## Run

Use Node.js **22.12 or later**. From the folder containing `package.json`, run:

```sh
npm ci
npm run dev
```

Open the local Vite URL shown in the terminal. If Windows PowerShell blocks npm scripts, use `npm.cmd ci` and `npm.cmd run dev`.

### Level access

On a fresh save, **only Level 1 is unlocked**. Completing a stage unlocks the next one. Locked cards and number-key shortcuts cannot start locked stages.

Click **Unlock all levels [U]** on Level Select for immediate access to all five stages. The required **U** judge shortcut does the same. Unlocks and personal bests persist in the browser, so an existing save may already have several stages open. To return to a fresh campaign, press **Esc** on Level Select to reach the title, then press **R twice** to confirm resetting saved progress.

## Campaign

| Stage                              | Objective and mechanics                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 · First Steps                    | Original starter stage: learn movement, jumping, coins, and the exit.                                                                                                                                                                                                                                                                                    |
| 2 · The Toolkit                    | Original starter stage: encounter the starter's platforming tools and entities.                                                                                                                                                                                                                                                                          |
| 3 · Verdant Hollow · Medium        | Reach the exit before the **58-second** clock expires. Read the laser warnings, ride moving platforms across the gaps, and stomp ambushers. Time remaining earns bonus score.                                                                                                                                                                            |
| 4 · Ares Inversion · Hard          | Press **Q** to reverse gravity. Retrieve the ceiling and floor keys and collect at least **13 of 21 coins** to open the airlock. Floor and ceiling guards fire crossing volleys. The HUD tells you which surface Q will send you toward next.                                                                                                            |
| 5 · The Cinder Reliquary · Extreme | Collect all **16 coins**, cross the marked Sun Gate, watch the dragon fly into the arena, and defeat it with **three accurate spirit shots** while dodging fast fan and burst attacks. The duel starts with three player hearts and three dragon HP. The gates reopen after victory so missed coins can still be collected before reaching the far exit. |

Stages 3–5 are the added challenge stages. Stages 1–2 remain the starter maps and are credited as such.

## Dragon duel

Crossing the Sun Gate seals the arena and summons the dragon. It **flies in along a curved path for 1.8 seconds** before the duel becomes active. The HUD says **DRAGON ENTERING — HOLD FIRE** during this entrance. It cannot attack or take damage during the fly-in, and pressing fire does not spend ammunition. The glowing target appears when the dragon is ready. Pause freezes the entrance animation as well as gameplay.

The dragon is now **4 times the player's rendered height**: **128px tall and 192px wide** for the 32px hero frame. Its original 3:2 aspect ratio is preserved. The dragon flies back and forth above the arena, and its body and wings remain harmless. Fireballs are the duel's damage source.

### Three accurate shots to win

Jump to line up with the dragon's moving, elevated weak point, face it, and press **Space** or **F**. A perfect shot is a horizontal beam that intersects the glowing circle, is within the 720px firing range, and has no solid terrain in its path. The target radius is 22px. Once the entrance finishes, every accurate shot removes exactly one HP; there is no hidden armor immunity. A 650ms weapon cooldown separates shots, and misses do not remove dragon HP.

| Successful shot | Dragon state                                                            | Warning time | Fireball speed |
| --------------- | ----------------------------------------------------------------------- | ------------ | -------------- |
| Before any hit  | **STRONG · 3 / 3 HP**                                                   | 650ms        | 500px/s        |
| First hit       | **WEAKENED · 2 / 3 HP**; slower flight and wing animation               | 750ms        | 450px/s        |
| Second hit      | **CRITICAL · 1 / 3 HP**; weaker and slower again                        | 850ms        | 400px/s        |
| Third hit       | **DEFEATED · 0 / 3 HP**; active and queued fire cleared, gates reopened | —            | —              |

### Extreme fire patterns

The dragon alternates between a **three-fireball fan** and a **two-shot burst**, with 260ms between the burst shots. Amber lines and target circles warn about every shot. Target positions lock when the warning begins, so moving afterward provides a way to dodge. The burst's second shot can lead the movement captured at that moment; it does not keep tracking the player afterward.

The first warning begins shortly after the fly-in. Faster projectiles and overlapping volleys demand movement and well-timed jumps. Each successful player shot slows active fireballs and the dragon's subsequent attacks. The warning time and recovery interval increase as its HP falls, while an attack already telegraphed still follows its announced timing.

The player starts the duel at **3 / 3 hearts**. Each damaging fireball removes one heart, so the third damaging hit defeats the player. The 1.2-second invulnerability window prevents simultaneous fan shots or a short burst from draining several hearts at once. Every projectile is removed on its first contact. Before the duel, ordinary stage hazards and enemies still apply.

The duel starts with **six spirit shots**. Purple orbs restore two shots and return after six seconds; passive recharge restores one shot every two seconds, up to six. Missed shots cannot permanently exhaust the player's weapon. After the dragon falls, both gates reopen; collect any missing coins and reach the exit.

## Controls

| Action                                | Control                                                                    |
| ------------------------------------- | -------------------------------------------------------------------------- |
| Move                                  | **A / D** or **Left / Right**                                              |
| Jump                                  | **W**, **Z**, or **Up** in every stage; **Space** also jumps in stages 1–4 |
| Reverse gravity on Mars               | **Q**                                                                      |
| Fire a spirit shot in the temple      | **Space** or **F**                                                         |
| Ask the expedition guide              | **H** or the **Ask AI [H]** button                                         |
| Pause / resume                        | **Esc** or **P**                                                           |
| Restart the current stage             | **R**                                                                      |
| Physics tuning                        | **Backtick / ~**                                                           |
| Select / start a stage                | **Left / Right**, then **Enter**; **1–5** directly start an unlocked stage |
| Unlock every stage for judging        | **U** or **Unlock all levels** on Level Select                             |
| Return from Level Select to the title | **Esc**                                                                    |
| Reset saved progress on the title     | **R**, then **R** again to confirm                                         |

Touch devices provide movement, jump, pause, Ask AI, and the stage's action button. Suggestions appear in their own upper panel; the Ask AI and touch action buttons occupy a separate bottom row. Replacing a local hint with an AI answer resets its display timer.

All five stages play a quiet instrumental loop. Pausing pauses the music; restarting replaces the previous loop. Coins, hits, death, firing, and victory have separate cues. The last-hit echo marks a previous danger location when a challenge stage is retried.

## AI guide and offline judging

**Ask AI uses Google Gemini by default.** To enable live suggestions, you only need to put your Gemini API key in the local environment file:

1. Create or view a key in [Google AI Studio](https://aistudio.google.com/apikey).
2. Copy `.env.example` to `.env.local` beside `package.json`. On macOS / Linux, run `cp .env.example .env.local`; in PowerShell, run `Copy-Item .env.example .env.local`.
3. Fill in **only `GEMINI_API_KEY`** in `.env.local`. The provider and model are already configured:

```dotenv
AI_PROVIDER=gemini
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```

4. Restart `npm run dev` or `npm run preview`, open a stage, and press **H** or click **Ask AI [H]**.

The model default is [Gemini 3.5 Flash-Lite](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite). If your project uses another available Gemini model, change `GEMINI_MODEL`. Gemini uses this variable; `AI_MODEL` is reserved for the optional Groq / xAI providers.

The browser asks the game's `/api/guide` route; that server route calls Gemini's native REST API. No additional SDK, dependency, or frontend configuration is required. The key remains on the server. Keep `.env.local` private and out of Git; do not place the key in `src/` or any `VITE_` variable. See [Google's key setup guidance](https://ai.google.dev/gemini-api/docs/api-key) and `docs/AI.md` for details.

### What the player sees

Only an explicit hint request invokes the AI guide. The game immediately displays a deterministic local move based on the stage, location, and objectives. If Gemini is configured, the server sends the anonymous stage, tile, elapsed time, hearts, coins, and two candidate moves. The model chooses a move and adds a short explanation, and the server validates the reply before displaying it.

An accepted live model reply is labelled **Expedition AI**. Immediate local guidance is labelled **Field guide** or **Frequent fall zone**. Seeing a local hint alone does not prove that a live Gemini request succeeded; live responses require your own valid key and model access.

**No API key is needed to play every stage or use the local guide.** Missing credentials, offline servers, rate limits, malformed responses, and timeouts leave local guidance available. Gameplay continues while a request is pending. The upstream request has a 3.8-second timeout, the browser request has a 4.5-second timeout, and server requests are throttled to at most one every four seconds.

Both `npm run dev` and `npm run preview` provide `/api/guide`. A static-only deployment uses local guidance unless a compatible server route is deployed separately. To demonstrate offline judging, run without credentials, ask for guidance, and keep playing.

### Optional providers

Gemini is already selected in `.env.example`. Existing Groq and xAI integrations remain available if explicitly selected:

| Provider         | Server-only variables                                           |
| ---------------- | --------------------------------------------------------------- |
| Gemini (default) | `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, optional `GEMINI_MODEL` |
| Groq             | `AI_PROVIDER=groq`, `GROQ_API_KEY`, optional `AI_MODEL`         |
| xAI              | `AI_PROVIDER=xai`, `XAI_API_KEY`, optional `AI_MODEL`           |

An explicit `AI_PROVIDER` uses only that provider's key. If the provider is omitted, configured keys are selected in this order: Gemini, xAI, then Groq. If no key is configured, guidance stays local. The commented examples in `.env.example` are optional alternatives, not extra setup steps.

### Death hotspots

A death adds one anonymous count to a four-tile zone. Development and preview servers share counts across players on the same server and save them in `.decodify-deaths.json`. The browser also retains local counts for offline use. Near a zone with repeated deaths, the requested hint can prioritize the terrain or hazard responsible. Only the stage and zone are posted to the death counter. Persistent shared history requires a writable, persistent server directory.

## Project layout

| Location                                                                             | Purpose                                                                                 |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `src/levels/`                                                                        | Five JSON maps, the starter template, and the world registry                            |
| `src/entities/`                                                                      | Player, enemies, items, platforms, and dragon rendering / damage states                 |
| `src/systems/StageChallenge.ts`                                                      | Timer, gravity puzzle, spirit shots, dragon fireballs, and arena objectives             |
| `src/systems/DragonCombat.ts`                                                        | Shared duel constants, phases, and shot geometry                                        |
| `src/systems/GameState.ts`                                                           | Run hearts, score, coins, and duel reset                                                |
| `src/systems/SaveManager.ts`                                                         | Locked stages, progression, best scores, and judge unlocks                              |
| `src/scenes/` and `src/ui/`                                                          | Menus, gameplay, HUD, hint panel, result screen, and touch controls                     |
| `src/config/`, `src/content/`, `src/core/`, `src/data/`, `src/utils/`, and `src/ai/` | Game configuration, factories, assets, level format, validation, and starter AI helpers |
| `scripts/expedition-guide.ts`                                                        | Server-side provider selection, response validation, and fallback                       |
| `public/assets/expedition/`                                                          | Dragon sheet, Mars and temple panoramas, music, and sound effects                       |
| `tests/unit/` and `tests/e2e/`                                                       | Unit tests and browser regression tests                                                 |
| `docs/SUBMISSION.md`                                                                 | Requirement traceability, manual verification, and a demo outline                       |

## Verification and build

Run the required submission gate:

```sh
npm run check
```

This checks the Decodify name, scans `src/` for hardcoded secrets, validates the level definitions, checks TypeScript, runs unit tests, and builds the game. The gate must finish with exit code **0** for submission.

Run browser regression tests separately:

```sh
npx playwright install chromium
npm run test:e2e
```

Build and serve the production bundle locally:

```sh
npm run build
npm run preview
```

The build is written to `dist/`. Serve it over HTTP; opening `dist/index.html` directly from a file URL is not the supported run path. A static host can serve the game, with local guide fallback as described above.

See `docs/VERIFICATION.md` for the final revision's actual check results, tested behavior, environment, and limits of coverage.

Run a manual campaign playthrough as well as automated checks. In particular, verify fresh-save locks, the unlock button and U shortcut, the dragon fly-in, jump-to-aim combat, both Extreme fire patterns, all three boss damage states, three-hit player defeat, readable hints, pause/restart, and offline guidance. See `docs/SUBMISSION.md` for the checklist and recording outline.

## Submission

Submit a clean Git repository and a **2–5 minute gameplay / code demo video**, along with the updated README and a passing `npm run check`. A hosted URL is optional. Exclude `node_modules`, `.env.local`, credentials, test output, and local death history. Review the accompanying `Decodify_Extreme_Demo.mp4` and push the verified source to your team's repository before sharing the entry.

The accompanying video is a captioned automated gameplay and code walkthrough. It shows level locking and unlocking, challenge mechanics, offline guidance, the Sun Gate entrance, live Extreme attacks, three accurate winning shots, and a separate three-hit player defeat. Encounter setup is labelled in the video; it is not a complete manual campaign playthrough or an authenticated live AI demonstration. The video is supplied separately from the source archive.

## Credits

Starter code, original stages, and starter assets come from [Forkship's Decodify Starter](https://github.com/Forkship/Decodify_Starter). Expedition maps, dragon animation, scenery, projectile effects, synthesized sounds, and guide integration were created for this build. Original starter asset details are in `docs/ASSETS.md`.

The supplied `docs/Decodify_Problem_Statement.pdf` is the competition brief. The extension guides retain starter examples; this README describes the active game.
