# Decodify Submission Guide

This guide maps the supplied competition brief to the project and describes what to verify before submitting. See `VERIFICATION.md` for the completed automated checks and their coverage limits. The accompanying `Decodify_Extreme_Demo.mp4` supplies the captioned gameplay and code walkthrough; repository push and the remaining manual review are team submission steps.

## Requirement traceability

| Rule                                                        | Implementation / evidence                                                                                                                                                                           | Final verification                                                                           |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| **R1 · Keep Decodify**                                      | `index.html`, `package.json`, `README.md`, `src/scenes/BootScene.ts`, and `src/scenes/LevelSelectScene.ts` retain the game name.                                                                    | Identity gate and visible title / browser tab.                                               |
| **R2 · Playable build**                                     | Campaign in `src/levels/worlds.ts`; collision, restart, and progression handling in `src/scenes/GameScene.ts`.                                                                                      | Complete a fresh-save run through all five stages; inspect browser errors.                   |
| **R3 · At least two new / substantially redesigned levels** | New challenge maps `src/levels/world1/1-3.json`, `1-4.json`, and `1-5.json`. The first two maps are credited starter content.                                                                       | Verify the timer route, gravity puzzle, and temple / boss route are finishable.              |
| **R4 · Custom mechanic or entity**                          | `src/systems/StageChallenge.ts` implements timer, lasers, key gate, gravity reversal, and projectile duel; `src/entities/enemies/Dragon.ts` and `src/systems/DragonCombat.ts` implement the dragon. | Demonstrate the fly-in, fan / burst patterns, and three-hit boss progression.                |
| **R5 · Polish and feedback**                                | Music / effects in `public/assets/expedition/`; separate suggestion and action areas in `src/scenes/HudScene.ts`; victory feedback in `src/scenes/ResultScene.ts`.                                  | Check readable text, damage / attack warnings, controls, and pause / restart sound behavior. |
| **R6 · README summary**                                     | Root README covers stages, mechanics, controls, credits, setup, and offline AI behavior.                                                                                                            | Confirm descriptions match the final build.                                                  |
| **R7 · Repository, check gate, and video**                  | `scripts/verify-submission.ts` runs the required gate; `.gitignore` excludes local secrets and generated working data.                                                                              | `npm run check` exits 0, clean source is pushed, and a 2–5 minute video is accessible.       |
| **Required judge shortcut**                                 | U and the visible unlock button on Level Select call `SaveManager.unlockAll(...)`.                                                                                                                  | Both methods unlock every registered campaign stage.                                         |
| **Offline AI rule**                                         | `src/systems/DeathHotspots.ts` supplies local guidance immediately; `scripts/expedition-guide.ts` validates optional model replies and handles provider failures.                                   | Missing credentials and an unavailable provider still allow hints and normal play.           |

The brief explicitly allows AI coding assistants for code, tests, and assets. It does not require unchanged tests or a separate comparison report. Originality still matters: credit the starter and do not present its unchanged maps or walkthrough examples as new work.

## Automated verification

Use Node.js 22.12 or later:

```sh
npm ci
npm run check
npx playwright install chromium
npm run test:e2e
```

On Windows PowerShell, substitute `npm.cmd` / `npx.cmd` if script execution is blocked. `npm run check` is mandatory; browser tests run separately. Preserve the final command results with the submitted version. A build or schema check does not replace a gameplay playthrough.

## Manual verification checklist

Use a fresh browser profile, or reach the title with Esc from Level Select and press R twice to reset progress. Then check:

- [ ] Only Level 1 starts on a fresh save. Clicking or pressing the digit for a locked stage leaves it locked and explains how to unlock it.
- [ ] Completing Level 1 opens Level 2; normal completion continues through the campaign. Reloading preserves legitimate progress.
- [ ] **Unlock all levels** opens all five stages. Repeat from a fresh save using **U** to verify the shortcut independently.
- [ ] Levels 1–5 load, accept input, pause / resume, and restart without browser errors. No previous scene's input or music remains active.
- [ ] In Level 3, the ferry can be boarded, laser warnings precede damage, the timer can be beaten, and expiry restarts or ends the run cleanly.
- [ ] In Level 4, Q works from both surfaces; both keys and 13 coins can be collected; the exit gate opens. Map edges cannot strand the inverted player offscreen.
- [ ] In Level 5, every required coin can be collected; crossing the Sun Gate seals the arena and starts a **1.8-second curved dragon fly-in** with **3 player hearts and 3 dragon HP**.
- [ ] During the entrance, the HUD says to hold fire, the dragon cannot attack or take damage, and firing spends no ammunition. Pause / resume freezes and resumes the flight; restart creates one clean encounter.
- [ ] The dragon is **4 times the player's rendered height** (128px tall for the 32px hero), patrols above the arena, and its body causes neither contact damage nor an impassable wall. The moving target can be reached with an ordinary jump.
- [ ] After arrival, accurate jump shots show **3 → 2 → 1 → 0 HP**. The first and second hits visibly weaken and slow the dragon; the third defeats it. Missed or obstructed shots do not count.
- [ ] The dragon alternates a three-shot **FAN** and two-shot **BURST**. Every shot has an amber warning, target positions stay locked, and moving away gives a dodge route. Strong / weakened / critical fireballs travel at 500 / 450 / 400px/s.
- [ ] Three separate damaging fireball hits reduce player hearts **3 → 2 → 1 → 0**. A simultaneous fan or short burst cannot bypass the 1.2-second invulnerability window, and each projectile is consumed on contact.
- [ ] Ammo recovers after misses, so spending every shot cannot permanently prevent victory.
- [ ] Dragon defeat clears active fireballs and queued burst shots and opens both gates. Missing coins can be recovered before the exit completes the campaign.
- [ ] H and **Ask AI** show a readable upper suggestion. Text does not overlap the Ask AI / touch buttons or essential status. A replacement suggestion gets its own reading time.
- [ ] Without credentials, hints appear immediately and the game keeps running. Repeat with the AI endpoint unavailable; no hang or crash occurs.
- [ ] Check desktop and a narrow / touch viewport. Confirm the canvas, menus, hint panel, and action buttons remain usable.

## Four-minute demo outline

The brief requires a **2–5 minute** recording with voiceover or captions showing gameplay and key code changes. This outline targets four minutes; use concise cuts between recorded gameplay segments.

| Time      | Show                                                                                                                 | Explain                                                                                                                            |
| --------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:20 | Decodify menu, fresh-save locks, unlock button and U shortcut.                                                       | Two credited starter maps and three added stages; judges can reach every stage.                                                    |
| 0:20–1:15 | Level 3 laser / ferry encounter and Level 4 gravity / key gate.                                                      | Distinct objectives, readable warnings, gravity controls, and the 13-coin requirement.                                             |
| 1:15–2:15 | Sun Gate fly-in, smaller airborne dragon, fan / burst patterns, damage states, and a three-hit player-defeat clip.   | Entrance gating, jumping to aim, stronger but telegraphed fire, three-hit weakening, ammo recovery, and gates reopening.           |
| 2:15–3:05 | `StageChallenge.ts`, `Dragon.ts`, `DragonCombat.ts`, level JSON, and HUD / save changes.                             | How entrance state, movement, attack patterns, progression, and the hint layout fit the starter architecture.                      |
| 3:05–3:40 | A hint request and no-credential / unavailable-provider fallback. If configured, also show a labelled live AI reply. | Local guidance is immediate, requests are bounded, and credentials stay on the server. Identify local versus live replies clearly. |
| 3:40–4:00 | Final check results, README credits, and campaign completion.                                                        | Confirm the submitted version, added work, and distinguishing mechanics.                                                           |

Record actual gameplay and actual command output. Do not substitute a simulated UI for the recording or describe an offline hint as a live model answer.

## Final handoff

1. Run verification against the final files and resolve failures.
2. Record and review the demo for legible gameplay, clear audio or captions, and a duration between two and five minutes.
3. Push clean source to your team's Git repository. Exclude `node_modules`, local environment files, API keys, local death history, and test output.
4. Submit the repository link, accessible demo link, updated README, and any required check evidence. A hosted build URL is optional.

The official brief is `docs/Decodify_Problem_Statement.pdf`, especially pages 3–4 (requirements and rules), 7–9 (AI, deliverables, and judging), and 12 (final checklist).
