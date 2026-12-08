# Hackathon challenges

A guided path from changing a number to building new mechanics. Each challenge names the files involved.

**Time budget (5-hour preliminary):** Challenges 1 to 6 give you a solid baseline in 2 to 3 hours. Challenges 7 to 11 cover custom cast, themes, and audio. Challenge 12 covers the optional AI Bonus track.

```bash
npm install
npm run validate    # levels are sane
npm run dev         # play
```

Useful while working (`npm.cmd` on Windows PowerShell if scripts are disabled):

```bash
npm run check       # runs name check + validate + typecheck + test + build
npm run typecheck   # catches most mistakes before the browser does
npm test            # fast unit tests
```

> **Keep the name.** The game is called **Decodify**. Leave the title screen, browser tab, `package.json`, and `README.md` saying **Decodify**. Change the levels, hero, story, art, mechanics, and music.

> **Originality matters.** Copying tutorial examples like `Bouncer` or `Gem` unchanged only covers the minimum baseline (`R3`/`R4`). Use these examples to learn the seams, then invent your own enemy behaviors, player abilities, and level ideas for the **Creativity and Identity (25%)** score.

> **AI Bonus track (up to +15%).** Base gameplay accounts for 100% of the core score (`30% Gameplay, 25% Technical, 25% Creativity, 20% Craft`). A working runtime AI feature in [Challenge 12](#challenge-12--add-ai-dynamic-content-advanced) adds up to +15% bonus if it degrades cleanly offline. See [AI.md](AI.md).

> The base game ships **silent** on purpose. Audio is [Challenge 11](#challenge-11--give-it-a-voice). See also [ASSETS.md](ASSETS.md#audio-is-a-participant-challenge).

---

## Challenge 1 — Put an NPC in a level (data only)

**Goal:** a character that talks to you, with no new code.

1. Open `src/levels/world1/1-2.json`.
2. In `objects`, add:

   ```json
   {
     "type": "npc.keeper",
     "x": 30,
     "y": 14,
     "name": "Nova",
     "lines": [
       "You made it past the pit.",
       "The spring over there is faster than walking.",
       "I would not trust the keeper. I am the keeper."
     ]
   }
   ```

3. Run `npm run validate`, then `npm run dev`.
4. Play 1-2 and walk into Nova. Each bump advances the dialogue.

**Done when:** the bubble appears, the name label is under the sprite, and the
lines cycle.

**Stretch:** register a second NPC type in `src/content/index.ts` by reusing the
`Npc` class with a different type string:

```ts
registerEntity(
  'npc.smith',
  (scene, spec) =>
    new Npc(scene, spec.x, spec.y, {
      name: 'Smith',
      lines: ['I fix things.', 'Mostly things I broke.'],
    }),
);
```

Then use `"type": "npc.smith"` in a level. That is the “1 line” extension.

---

## Challenge 2 — Write a new enemy

**Goal:** an enemy that is not a `Walker`, with its own movement.

1. Create `src/entities/enemies/Bouncer.ts`:

   ```ts
   import { Enemy } from '@/entities/Enemy';
   import { TEX } from '@/core/textures';
   import type { GameScene } from '@/scenes/GameScene';

   export class Bouncer extends Enemy {
     private dir = -1;

     constructor(scene: GameScene, x: number, y: number) {
       super(scene, x, y, TEX.walker, 0);
       this.body.setSize(24, 26);
       this.body.setOffset(4, 6);
       this.points = 150;
       this.setTint(0xffa45c);
       scene.groups.enemies.add(this);
     }

     protected tick(): void {
       if (this.body.blocked.left) this.dir = 1;
       if (this.body.blocked.right) this.dir = -1;

       this.setVelocityX(this.dir * 45);
       if (this.body.blocked.down) this.setVelocityY(-330);
       this.setFlipX(this.dir > 0);
     }
   }
   ```

2. Register it in `src/content/index.ts`:

   ```ts
   import { Bouncer } from '@/entities/enemies/Bouncer';
   registerEntity('enemy.bouncer', (scene, spec) => new Bouncer(scene, spec.x, spec.y));
   ```

3. Place one on solid ground, for example in 1-2:

   ```json
   { "type": "enemy.bouncer", "x": 40, "y": 14 }
   ```

4. Validate, run, and stomp it.

**Done when:** it hops toward you, turns at walls, can be stomped, disappears
with the squash animation, and awards 150 points.

**If it falls through the floor or you pass through it:** you forgot
`scene.groups.enemies.add(this)`. The group is what the collisions are wired to.

**Stretch:** make an enemy that only turns when it hits a wall (no ledge check),
or one that walks faster when the player is close. Everything you need is in
`tick()` and `this.body`.

---

## Challenge 3 — Build a level

**Goal:** a third level that appears in level select.

1. Copy `src/levels/world1/_template.json` to
   `src/levels/world1/1-3.json`.
2. Change `id` to `"1-3"`, `name`, and `theme` (try `"cave"`).
3. Edit the map. Keep every row the same length. Put a floor under the goal.
4. Add at least:
   - 5 coins,
   - 2 enemies,
   - 1 NPC,
   - a spring or a moving platform,
   - exactly one goal.
5. Import and register it in `src/levels/worlds.ts`:

   ```ts
   import level13 from './world1/1-3.json';

   // inside WORLDS[0].levels:
   level13 as unknown as LevelDef,
   ```

6. `npm run validate`, then `npm run dev`.

**Testing a locked new level:** the game unlocks the next level when you beat the previous one. On the Level Select screen, press **`U`** to unlock all levels immediately (useful while testing and for judges), or paste this in the browser console and reload:

```js
localStorage.setItem(
  'decodify.save.v1',
  JSON.stringify({ version: 1, unlocked: ['1-1', '1-2', '1-3'], best: {} }),
);
```

**Done when:** the card appears, it is playable, and finishing it saves a best.

**Stretch:** make a second world by adding an object to `WORLDS` with `id: 2`.
The level-select scene lays worlds out automatically.

---

## Challenge 4 — Replace the hero art

**Goal:** the game still plays exactly the same, but the hero is yours.

The default hero is drawn with canvas. Two paths — full detail, drawing tools,
and fixes are in **[CHARACTERS.md](CHARACTERS.md)**.

### Path A — edit the drawing

Open `src/core/textures.ts` and find `drawHero`. It draws eight 32×32 frames
side by side. Change the colours, the silhouette, or add a hat. Reload.

### Path B — use a PNG

1. Draw your hero in any pixel editor, then make a **256×32** PNG, eight frames
   of 32×32, transparent background, in this order:

   > Not sure what that looks like? Open `public/assets/demo-hero.png`, or the
   > annotated 3× guide in [CHARACTERS.md](CHARACTERS.md#the-hero-needs-eight-frames).

   ```
   0 idle | 1 2 3 4 run | 5 jump | 6 fall | 7 hurt
   ```

2. Save it as `public/assets/hero.png`.
3. In `src/scenes/BootScene.ts` → `PreloadScene.preload()`:

   ```ts
   this.load.spritesheet('my-hero', 'assets/hero.png', {
     frameWidth: 32,
     frameHeight: 32,
   });
   ```

4. In `src/content/player.ts`, set:

   ```ts
   texture: 'my-hero',
   ```

5. If the art is wider than the collision box, adjust `body.width/height` and
   `offsetX/offsetY` in `PLAYER_SPEC`. Keep the body a little narrower than the
   drawing.

**Done when:** idle, run, jump, fall, and hurt all show the right frames. If
frames look shuffled, your sheet order does not match `PLAYER_SPEC.anims` —
fix the arrays, not the scenes.

---

## Challenge 5 — Tune the jump for a specific gap

**Goal:** use the live panel, then commit the numbers.

1. In a test level, make a gap that is **4 tiles wide** (128 px) at the same
   height on both sides.
2. Play. Press `~`. Try to clear it with a held jump.
3. Adjust `jumpVelocity` first. Remember:

   ```
   jump height ≈ jumpVelocity² / (2 × gravity)
   ```

   With the default gravity of 1900, a 128 px jump needs about
   `sqrt(2 × 1900 × 128) ≈ 697`. Horizontal distance also depends on `maxRun`
   and air time.

4. If the jump feels right but the ledge is unforgiving, raise `coyoteMs` or
   `jumpBufferMs` instead of raising the jump again.
5. Copy your final numbers into the `TUNING` object in
   `src/config/physics.ts`.
6. Press `0` in the panel to clear `localStorage` overrides, reload, and confirm
   it still feels the same. If it does not, you missed step 5.

**Done when:** the gap is clearable with a held jump, a tap gives a visibly
shorter hop, and a fresh reload keeps the feel.

**Stretch:** make a second character with a different `PLAYER_SPEC` feel by
changing `jumpCut` and `maxRun` — a floaty one and a heavy one.

---

## Challenge 6 — Add a collectible worth more

**Goal:** a gem that uses the coin pipeline but awards bonus points.

1. Add an optional bonus to `src/entities/Coin.ts`:

   ```ts
   collected = false;
   /** Extra points awarded on pickup, on top of the coin's 10. */
   bonusScore = 0;
   ```

2. In `src/scenes/GameScene.ts`, inside `handleCoin`, after
   `gameState.addCoin()`:

   ```ts
   if (coin.bonusScore > 0) gameState.addScore(coin.bonusScore);
   ```

3. Create `src/entities/Gem.ts`:

   ```ts
   import { Coin } from '@/entities/Coin';
   import type { GameScene } from '@/scenes/GameScene';

   export class Gem extends Coin {
     constructor(scene: GameScene, x: number, y: number) {
       super(scene, x, y);
       this.setTint(0x7ef2d0);
       this.bonusScore = 40;
     }
   }
   ```

   `Coin` already adds itself to `scene.groups.coins`, so the gem inherits the
   overlap and the pop animation.

4. Register it and place some:

   ```ts
   registerEntity('gem', (scene, spec) => new Gem(scene, spec.x, spec.y));
   ```

   ```json
   { "type": "gem", "x": 26, "y": 13 }
   ```

**Done when:** the gem looks different, awards 50 total (10 + 40), and the HUD
score jumps by 50. The coin counter should still go up by 1.

**Stretch:** add a heart pickup with its own group and collision. You will edit
`WorldGroups`, `GameScene.create`, `setupCollisions`, and add a handler — four
small edits. That is the pattern for any pickup that is not a score item.

---

## Challenge 7 — Make a theme

**Goal:** a level that feels like a different time of day.

1. Add `'night'` to `ThemeName` in `src/types.ts`:

   ```ts
   export type ThemeName = 'meadow' | 'cave' | 'dusk' | 'night';
   ```

2. Add it to `THEMES` in `src/config/theme.ts`:

   ```ts
   night: {
     sky: 0x101a33,
     hillFar: 0x1c2b4a,
     hillNear: 0x2a3f63,
     cloud: 0x8fa8d8,
     accent: 0x9fc2ff,
   },
   ```

3. Set `"theme": "night"` in a level and play it.

**Done when:** the sky, hills, and clouds change, and the level is still
readable. If the hero disappears into the background, adjust `hillNear` — that
is the layer directly behind the play area.

**Stretch:** add stars to `createBackground` in `src/core/background.ts` when
the theme has a dark sky.

---

## Challenge 8 — Add a double jump

**Goal:** change the character's movement without editing the base controller.

`Player` exposes a `tryAirJump()` hook specifically for this. It is called when
a jump is pressed and there is no grounded jump or coyote jump available.

```ts
// src/content/player.ts
import { Player } from '@/entities/Player';
import { TUNING } from '@/config/physics';

class DoubleJumper extends Player {
  private airJumps = 1;

  override update(time: number, delta: number): void {
    // Landing refills the air jump. `blocked.down` is from the physics step
    // that ran just before this update.
    if (this.body.blocked.down) this.airJumps = 1;
    super.update(time, delta);
  }

  protected override tryAirJump(): boolean {
    if (this.airJumps <= 0) return false;
    this.airJumps -= 1;
    this.body.setVelocityY(-TUNING.jumpVelocity * 0.85);
    return true;
  }
}

export function createPlayer(scene: GameScene, x: number, y: number): Player {
  return new DoubleJumper(scene, x, y, PLAYER_SPEC);
}
```

**Done when:** you can jump once from the ground and once more in the air, the
second jump is slightly weaker, landing refills it, and the variable-height jump
still works on both.

**Stretch:** triple jump (`airJumps = 2`), a dash on `input.down`, or a glide
that clamps downward velocity while the jump button is held.

---

## Challenge 9 — Make it yours

Combine what you have:

- replace at least one more sprite (coin, walker, tiles);
- add a second NPC who says something about your level;
- build a level that teaches one idea without any text;
- write a paragraph in the README about what you changed.

**Done when:** a friend can play from the title screen to your new level without
you explaining anything.

---

## Challenge 10 — Build your own cast

**Goal:** the game stops feeling like a starter. It has characters with names,
voices, and a place in the world.

### Part A — three NPCs, three voices

Register a small cast in `src/content/index.ts`. Reuse `Npc`; the only new
things are the name, the tint, and the lines.

```ts
import { Npc } from '@/entities/Npc';

registerEntity('npc.tinker', (scene, spec) =>
  new Npc(scene, spec.x, spec.y, {
    name: 'Tinker',
    lines: ['Every spring is a promise.', 'Some promises launch you into spikes.'],
  }).setTint(0x9fe6ff),
);

registerEntity('npc.wren', (scene, spec) =>
  new Npc(scene, spec.x, spec.y, {
    name: 'Wren',
    lines: ['I mapped this place.', 'Then the map walked off.'],
  }).setTint(0xffc48a),
);
```

Place one of each in a level:

```json
{ "type": "npc.tinker", "x": 8, "y": 14, "name": "Tinker" },
{ "type": "npc.wren", "x": 24, "y": 14, "name": "Wren" }
```

> The `name` in JSON is ignored by this factory (the factory hard-codes it), but
> leaving it in the level file documents who is standing there. If you want the
> name to be data-driven, copy the `npc.keeper` factory instead.

**Give an NPC its own face.** A tint is a fast start, but a real drawing is the
goal. Start from `public/assets/demo-npc.png` if you want a working reference,
or draw your own **32×32 PNG** with a transparent background, save it as
`public/assets/npc-tinker.png`, and preload it:

```ts
// PreloadScene.preload()
this.load.image('npc-tinker', 'assets/npc-tinker.png');
```

Then either register the type with `texture: 'npc-tinker'`, or use the built-in
`npc.keeper` factory and set it in level JSON:

```json
{ "type": "npc.keeper", "x": 8, "y": 14, "name": "Tinker", "texture": "npc-tinker" }
```

The file path rules and box-size fixes are in
[CHARACTERS.md](CHARACTERS.md#load-an-npc-path-b-step-by-step).

### Part B — give the cast a rival

An enemy with a personality reads as a character, not a hazard. Subclass
`Walker`, tint it, and make it patrol a named area:

```ts
import { Walker } from '@/entities/enemies/Walker';

export class Rival extends Walker {
  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y);
    this.setTint(0xff7a9c);
    this.points = 200;
  }
}
```

Register it as `enemy.rival` and place exactly one. One recurring rival is
stronger than five anonymous walkers.

### Part C — make the hero yours

Pick one, not both:

- **Art identity:** replace the hero sheet (challenge 4) so the silhouette is
  recognisably your character.
- **Mechanical identity:** subclass `Player` (challenge 8) so the character
  moves in a way no other team's does — a dash, a glide, a double jump.

**Done when:** a player can name every character they met, each NPC reads as a
different person, and the hero has one trait you would mention in a pitch.

**Stretch:** make an NPC react to progress. Keep the authored lines, then call
`setLines` after a milestone:

```ts
const wren = this.groups.npcs.getChildren().find((npc) => (npc as Npc).npcName === 'Wren');
if (wren) (wren as Npc).setLines(['You actually made it.', 'I owe someone a coin.']);
```

---

## Challenge 11 — Give it a voice

**Goal:** music, three sound effects, and a mute toggle — without breaking the
silent baseline.

The starter ships **silent on purpose**. This challenge adds sound as an
opt-in. The game must still boot, play, and complete if every audio file is
missing.

### Step 1 — get license-safe audio

Put files in `public/audio/`. Generate simple tones with a script, or use a
CC0 pack (see [ASSETS.md](ASSETS.md#where-to-get-license-safe-art)). Suggested
set:

| Key     | File        | When                |
| ------- | ----------- | ------------------- |
| `jump`  | `jump.wav`  | player jumps        |
| `coin`  | `coin.wav`  | coin collected      |
| `stomp` | `stomp.wav` | enemy stomped       |
| `music` | `music.ogg` | looping level theme |

Keep files small (a few hundred KB total) and short. Do not use a track you
cannot license.

### Step 2 — preload them

In `src/scenes/BootScene.ts` → `PreloadScene.preload()`:

```ts
this.load.audio('jump', 'audio/jump.wav');
this.load.audio('coin', 'audio/coin.wav');
this.load.audio('stomp', 'audio/stomp.wav');
this.load.audio('music', 'audio/music.ogg');
```

If a file is missing, Phaser logs a load error. Since sound is optional, guard
playback with `this.sound.get(key)` or wrap the play site in a small helper.

### Step 3 — play at the event site

Add a tiny helper so a missing sound never throws:

```ts
// src/core/sfx.ts
import Phaser from 'phaser';

export function playSfx(scene: Phaser.Scene, key: string): void {
  if (!scene.sound.get(key)) return;
  scene.sound.play(key, { volume: 0.6 });
}
```

Then call it where the thing happens:

- `src/entities/Player.ts` — after a successful jump, `playSfx(this.scene, 'jump')`.
- `src/scenes/GameScene.ts` → `handleCoin` — `playSfx(scene, 'coin')`.
- `src/scenes/GameScene.ts` → `handleEnemy` (stomp branch) — `playSfx(scene, 'stomp')`.
- `src/scenes/GameScene.ts` → `completeLevel` — a short victory sting.

You can also subscribe to the bus (`src/core/EventBus.ts`) for `coins:changed`
and `level:complete` instead of editing each handler. Remove your listener on
`shutdown`.

### Step 4 — music without autoplay pain

Browsers block audio before the first user gesture. Start music on the first
key press or the first level start, not in `create()`:

```ts
const music = this.sound.add('music', { loop: true, volume: 0.35 });
this.input.keyboard?.once('keydown', () => music.play());
```

Phaser also exposes `this.sound.unlock()` after a gesture. Test in a fresh tab.

### Step 5 — mute, persisted

Add a mute key (for example `M`) and store the choice like the tuning overrides
do. Wire it to `this.sound.mute` and update the README controls table.

```ts
const MUTE_KEY = 'decodify.muted.v1';
let muted = localStorage.getItem(MUTE_KEY) === '1';
this.sound.mute = muted;
this.input.keyboard?.on('keydown-M', () => {
  muted = !muted;
  this.sound.mute = muted;
  localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
});
```

**Done when:** jumping, collecting, and stomping all make a sound; music loops;
`M` mutes instantly; reloading remembers the setting; deleting `public/audio/`
still boots and plays the game (silently).

**Stretch:** randomise coin pitch with `rate`, lower music volume on pause, or
add a separate “music volume” and “SFX volume” slider to the pause scene.

---

## Challenge 12 — Add AI: dynamic content (advanced)

**Goal:** the game generates something at runtime — dialogue, a level, or a
cast — with a local OpenAI-compatible model. This is the highest-scoring
challenge in the workshop.

> **Read [AI.md](AI.md) first.** It has the full setup, prompts, validation,
> failure behaviour, and shipping notes. What follows is the short version.

### Why it wins

Levels, sprites, and physics tweaks are table stakes. A game whose content is
different every run, or whose NPCs answer the _situation_, demonstrates systems
thinking plus a working integration. Judging rewards that.

### Setup in four commands

```bash
cp .env.example .env.local     # add your local gateway URL + key
npm run dev                    # dev proxy is already configured for /llm
# in the browser console:
await fetch('/llm/v1/models').then((r) => r.status);
```

The kit already provides `src/ai/client.ts`, the `FREELLMAPI_URL` dev proxy,
`registerLevel()` for runtime levels, and `Npc.setLines()` for dialogue.

### Pick one demo (do not do all three)

1. **Dynamic dialogue (smallest, still impressive).** After the level builds,
   call `askLines` with the level name and NPC role, then `npc.setLines(...)`.
   Keep the authored lines as fallback.
2. **Generated level (highest impact).** Ask for a `LevelDef` JSON, run it
   through `validateLevel`, `registerLevel`, then
   `this.scene.start('Game', { levelId })`. Put it behind a level-select button.
3. **Generated cast.** Ask for an array of `{ name, role, lines }`, then place
   those NPCs in a generated level.

### The non-negotiables

- **Fallback first.** The game must complete with the gateway switched off.
- **Never await in the game loop.** Fire the request, keep playing, apply later.
- **Validate every response.** `validateLevel` for maps, a type guard for JSON,
  `askLines` for dialogue.
- **No key in git.** `.env.local` is ignored; never prefix a real key with
  `VITE_`.
- **Demo the failure.** Turn the gateway off and show the game still works.

**Done when:** one AI feature visibly changes the game, the offline path is
unbroken, generated levels pass validation, and you can explain in one sentence
what the model decides versus what the game guarantees.

**Stretch:** retry once with the validator's errors in the prompt; cache the
last good generation so a restart is instant; add a “seed” field so a judge can
replay the same level.

---

## Common failures

| Symptom                                                      | Likely cause                              | Fix                                                             |
| ------------------------------------------------------------ | ----------------------------------------- | --------------------------------------------------------------- |
| New enemy falls through the floor / player passes through it | not in the enemy group                    | `scene.groups.enemies.add(this)`                                |
| NPC says nothing                                             | wrong tile (inside a wall) or no overlap  | move it to an empty tile above ground; `npm run validate`       |
| New level does not appear                                    | not imported/added in `worlds.ts`         | import + add to `levels`                                        |
| New level is greyed out                                      | not unlocked in the save                  | beat the previous level, or edit `localStorage` (challenge 3)   |
| Sprite is invisible                                          | wrong texture key or preload path         | check `TEX` / `public/assets/` spelling; open the console       |
| Level fails validation                                       | ragged rows, unknown legend char, no goal | read the row number and message from `npm run validate`         |
| Build fails on a type                                        | JSON cast or new field missing            | `npm run typecheck`; do not use `any` to silence it             |
| Tuning “didn't stick” after reload                           | only in `localStorage`, not in the file   | copy values into `TUNING`, press `0`                            |
| Sound is silent or throws on boot                            | autoplay policy or missing audio file     | start music on a key press; guard playback with `sound.get`     |
| AI feature returns nothing                                   | gateway down, wrong URL, or bad key       | check `/llm/v1/models`; fix `.env.local`; restart `npm run dev` |
| Generated level crashes on start                             | an unvalidated `LevelDef`                 | call `validateLevel` inside the `askJson` guard                 |
| Browser console error on boot                                | syntax error or missing import            | check the red text; `npm run build` gives a file/line           |

## Definition of done for the workshop

- [ ] **The game is still called Decodify** (title screen, tab, `package.json`).
- [ ] `npm run validate` passes.
- [ ] `npm run typecheck` passes.
- [ ] `npm test` passes.
- [ ] `npm run build` succeeds.
- [ ] The game boots to the title screen with no console errors.
- [ ] Your level is reachable from level select.
- [ ] Your character/enemy/NPC appears in the level you expect.
- [ ] If you added audio, the game still boots and plays with no audio files.
- [ ] If you added AI, the game completes with the gateway switched off.
- [ ] You wrote down one thing you would add next.

Ship it — as **Decodify**.
