# Decodify — Verification Results

## Gemini integration — latest revision

The latest change adds Gemini to the server-side Ask AI route and updates the environment template, setup documentation, and provider tests.

| Check                               | Result                                                                                 |
| ----------------------------------- | -------------------------------------------------------------------------------------- |
| Required submission gate            | `npm run check` exited with code **0**.                                                |
| Unit tests                          | **60 passed** across 7 files, including **28 guide-route tests**.                      |
| Level validation                    | **5 levels valid, 0 warnings**.                                                        |
| TypeScript and production build     | Passed.                                                                                |
| Targeted Gemini browser integration | Passed: actual Vite route, accepted native-response fixture, and quota-error fallback. |
| Server-key isolation                | Passed: dummy key absent from browser traffic and production output.                   |

The guide tests verify the native Gemini request and response shapes, server-only key header, model selection, structured output, filtered game state, exclusion of thought parts, validated move choices and explanations, quota / network / timeout fallback, request throttling, and route registration for development and production preview. Existing Groq and xAI behavior is also covered.

The browser smoke used the real game, a real Vite server, and the actual `/api/guide` middleware with a fake server-only key. The server's outbound Google request was replaced with a native Gemini fixture. Clicking Ask AI displayed immediate local guidance, followed by the validated **Expedition AI** answer. A subsequent upstream 429 response after both cooldowns kept local guidance available. No browser runtime errors occurred.

The same check inspected **70 browser requests and 53 text responses**: the two guide requests stayed on the game's origin, no browser request went directly to Google, and the dummy key appeared in none of the inspected traffic. A separate production build with that dummy key configured also passed; **22 output files** were scanned with **0 key matches**.

No real Gemini API key was supplied. Provider-response fixtures validate the integration contract; they do not establish authenticated connectivity, account permissions, available quota, or real model response quality.

## Extreme gameplay revision — earlier results

Verified on 8 December 2026 against the smaller flying dragon and harder Extreme combat. The **35 unit / 14 browser** totals below describe that earlier gameplay revision and the accompanying Extreme demo. The full gameplay browser suite was not rerun for the Gemini server integration; current verification is listed above.

### Results

| Check                                  | Result                                                                                  |
| -------------------------------------- | --------------------------------------------------------------------------------------- |
| Dependency installation                | `npm ci` succeeded with the supplied lockfile.                                          |
| Required submission gate               | `npm run check` exited with code **0**.                                                 |
| Decodify naming and source secret scan | Passed.                                                                                 |
| Level validation                       | **5 levels valid, 0 warnings**.                                                         |
| TypeScript                             | Passed.                                                                                 |
| Unit tests                             | **35 passed** across 7 files.                                                           |
| Production build                       | Passed.                                                                                 |
| Browser regression tests               | **14 passed**, 0 failures, 0 skipped, 0 flaky results.                                  |
| Extra package hygiene review           | No private environment file or detected hardcoded provider key in the delivered source. |

The browser suite used the production bundle. The supplied Playwright configuration was retained; this environment used an external configuration to select an available Chromium executable because the standard browser download endpoint was unavailable. The external launcher is test infrastructure and is not a game dependency. Run the ordinary documented Playwright commands on your own machine.

### Behavior checked in the browser

- A fresh save allows Level 1 and locks Levels 2–5. Locked pointer, keyboard, and direct scene starts are rejected.
- Clicking **Unlock all levels** opens all five stages and survives a reload. **U** also unlocks the campaign.
- Completing Level 1 unlocks Level 2 and starts it through the normal result screen.
- The dragon is exactly **4 times the player's displayed height**, or **192 × 128 px** for the 32px hero.
- The Sun Gate starts a **1.8-second curved fly-in**. Early shots spend no ammunition or dragon HP. Pausing freezes entry; restarting during flight cancels the old encounter and its attack schedule.
- A grounded / wrong-facing shot misses the airborne target. Three actual keyboard-controlled jump shots reduce dragon HP **3 → 2 → 1 → 0**. Animation slows after both nonfatal hits.
- Dragon body contact remains safe. Three separate, naturally scheduled damaging fireballs reduce player hearts and lead to game over on the third hit.
- Moving after a locked warning avoids the faster multi-fireball fan. Browser assertions observed multiple projectiles travelling at least 400px/s. An empty weapon regenerates a shot without requiring an orb.
- Unit tests verify the fan and burst target patterns, bounded flight path, target heights within normal jump reach, and weakening from 500 to 450 to 400px/s. The first volley launches before the earliest possible three-shot kill.
- Defeating the dragon clears fireballs and reopens both gates. The exit remains locked until the coin requirement is met, then completes the campaign.
- Level 3's timed completion path and Level 4's gravity, keys, coin quota, and final gate work.
- An inverted player cannot leave a horizontal map edge indefinitely, and an out-of-bounds upward fall recovers through the death/restart path.
- Ask AI supplies local guidance when its route fails. A delayed fixture response gets its own reading time rather than being hidden by the old hint timer.
- Menu headings, unlock controls, suggestions, challenge status, and action buttons have separate bounds, including a **390 × 844** touch viewport with actual taps.

### Scope and remaining submission steps

Combat and objective tests reposition the player to set up isolated encounters. They exercise live shots, scheduled fireballs, damage, gravity, gates, and scene transitions; they are not a claim of a complete manual campaign playthrough.

No live provider credentials were supplied. Local/offline behavior and validated provider-response fixtures were tested; an authenticated live upstream AI request was not tested.

The build reports a nonfatal bundle-size advisory for Phaser and a Vite advisory about future configuration loading. Neither prevented validation, testing, or the production build.

The delivered source still needs to be pushed to your team's repository and submitted with an accessible demo link. `docs/SUBMISSION.md` maps the competition requirements and provides the final manual checklist. Review the accompanying automated gameplay demo, and record any additional team narration or full-route footage you want to include.
