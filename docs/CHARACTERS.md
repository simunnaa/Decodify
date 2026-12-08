# Draw a character and load it

There are **two ways** to make a character look like yours. Pick one; you do
not need both.

| Path                  | You edit                                       | Use it when                             |
| --------------------- | ---------------------------------------------- | --------------------------------------- |
| **A — Draw in code**  | `src/core/textures.ts` (`drawHero`, `drawNpc`) | You want to stay in one file, no images |
| **B — Draw an image** | `public/assets/` + `PreloadScene` + a spec     | You want real sprites from an editor    |

The game ships with Path A already done for you: every sprite is drawn with
Canvas at boot. Path B is how you replace that placeholder art with your own.
The rest of this page is mostly Path B, because that is where “where do I put
my drawing?” usually goes wrong.

<img src="images/character-pipeline.png" alt="Draw an 8-frame strip, export a 256×32 PNG, save it in public/assets, preload it under a texture key, and point PLAYER_SPEC.texture at that key." width="900">

---

## Try the included demo characters first

`public/assets/` ships with three ready-made examples. They are real, loadable
files — not mockups. Use them to see the pipeline work before you draw anything.

| File                           | Size   | What it is                         |
| ------------------------------ | ------ | ---------------------------------- |
| `public/assets/demo-hero.png`  | 256×32 | 8-frame hero strip (teal explorer) |
| `public/assets/demo-npc.png`   | 32×32  | One friendly NPC (green robot)     |
| `public/assets/demo-enemy.png` | 64×32  | 2-frame enemy strip (red slime)    |

<img src="../public/assets/demo-hero.png" alt="The demo hero strip: eight 32×32 frames" width="512">

**See the demo hero in game (30 seconds):**

1. In `src/scenes/BootScene.ts` → `PreloadScene.preload()`, uncomment:
   ```ts
   this.load.spritesheet('demo-hero', 'assets/demo-hero.png', {
     frameWidth: 32,
     frameHeight: 32,
   });
   ```
2. In `src/content/player.ts`, set `texture: 'demo-hero'`.
3. Run `npm run dev`. The hero on the title screen and in every level is now
   the teal demo character.
4. Change it back to `texture: 'hero'`, then replace `demo-hero.png` with your
   own drawing and repeat.

To see the demo NPC, uncomment `this.load.image('demo-npc', 'assets/demo-npc.png')`
and put `"texture": "demo-npc"` on an NPC object in a level.

---

## Where files go

```
public/
  assets/        ← character art goes here (this folder exists now)
    hero.png
    npc-smith.png
  audio/         ← optional sound (challenge 11)
```

`public/` is special in Vite: files inside it are served from the site **root**.

- File on disk: `public/assets/hero.png`
- URL used in code: `assets/hero.png`
- **Not** `public/assets/hero.png`, and **not** `/public/assets/hero.png`.

If you get this path wrong, the browser console shows a 404 for the image and
the sprite appears as a missing-texture box. That is the first thing to check.

---

## Draw the art

Any pixel-art editor works. You do **not** need paid software.

| Tool                                         | Cost   | Notes                                      |
| -------------------------------------------- | ------ | ------------------------------------------ |
| [Piskel](https://www.piskelapp.com)          | Free   | Browser-based, exports sprite strips       |
| [LibreSprite](https://libresprite.github.io) | Free   | Aseprite-compatible, desktop               |
| [Krita](https://krita.org)                   | Free   | Full paint app; use a pixel brush          |
| [Aseprite](https://www.aseprite.org)         | Paid   | The pixel-art standard                     |
| Figma / Photoshop                            | Varies | Fine, but turn off anti-aliasing on export |

Settings that save time:

- **Transparent background.** Delete the background layer; do not paint white.
- **32×32 per frame.** The game's hero and NPC bodies assume this scale.
- **Export at 1×.** Do not scale up. `pixelArt: true` handles display scaling.
- **PNG or WebP.** Never JPEG for sprites — it fuzzes edges.
- **Keep the character centred**, feet near the bottom of the frame, with a
  little empty space around the outline.

### The hero needs eight frames

The player is one horizontal strip. Keep this order:

```
frame:   0      1    2    3    4      5     6     7
        idle   run  run  run  run   jump  fall  hurt
```

So the canvas is **256×32** (8 × 32) and the file is `public/assets/hero.png`.
More frames than eight are fine _only_ if you also update the arrays in
`PLAYER_SPEC.anims`; the animation names are data, not scene code.

<img src="images/hero-sheet-guide.png" alt="The demo hero sheet enlarged: frame 0 idle, frames 1–4 run, 5 jump, 6 fall, 7 hurt." width="900">

The guide is the included `demo-hero.png` enlarged 3×. The grey checkerboard
means “transparent”, and the order is exactly what the game expects. If your
sheet does not look like this, the animation will be wrong even if the drawing
is good.

### An NPC needs one frame

An NPC is a single **32×32** PNG, for example `public/assets/npc-smith.png`.
The drawing can be any shape; the pink box is the collision body the game uses.

<img src="images/npc-guide.png" alt="The demo NPC enlarged: a 32×32 transparent image with a 26×28 collision body offset by 3×4 pixels." width="660">

---

## Load the hero (Path B, step by step)

### 1. Put the file in place

```
public/assets/hero.png
```

### 2. Preload it

Open `src/scenes/BootScene.ts`, find `PreloadScene.preload()`, and add:

```ts
this.load.spritesheet('my-hero', 'assets/hero.png', {
  frameWidth: 32,
  frameHeight: 32,
});
```

- `my-hero` is the **texture key**. It is the name the rest of the code uses.
- `assets/hero.png` is the URL, relative to `public/`.

### 3. Point the player at it

Open `src/content/player.ts` and change one line:

```ts
export const PLAYER_SPEC: PlayerSpec = {
  texture: 'my-hero', // was 'hero'
  // ...
};
```

That is the whole swap. `BootScene` registers the animations from
`PLAYER_SPEC.anims` after loading, and the title screen now uses
`PLAYER_SPEC.texture`, so your character appears everywhere.

### 4. Fix the collision box if the art is bigger

`PLAYER_SPEC.body` is independent of the drawing:

```ts
body: { width: 16, height: 24, offsetX: 8, offsetY: 5 },
```

- `width` / `height` are the collision box in pixels.
- `offsetX` / `offsetY` move that box inside the 32×32 frame.
- Keep the box **narrower** than the drawing and anchored at the feet.

If your hero sinks into the floor, `height` is too tall or `offsetY` is too
small. If the hero floats, the opposite. Turn on physics debug in `src/main.ts`
(`arcade: { debug: true }`) to see the box while you tune.

---

## Load an NPC (Path B, step by step)

The built-in `npc.keeper` factory now accepts an optional `texture`.

### 1. Put the file in place

```
public/assets/npc-smith.png
```

### 2. Preload it

```ts
// PreloadScene.preload()
this.load.image('npc-smith', 'assets/npc-smith.png');
```

Use `load.image`, not `load.spritesheet` — an NPC is one frame.

### 3. Use it in level JSON

```json
{
  "type": "npc.keeper",
  "x": 12,
  "y": 14,
  "name": "Smith",
  "texture": "npc-smith",
  "lines": ["I make the tools.", "You break the tools."]
}
```

`npm run validate` checks the position; the texture is loaded at boot. If the
NPC is a missing-texture box, the key in JSON and the key in `this.load.image`
do not match.

### 4. Register a reusable NPC type (optional)

If you want the texture baked into a character, register a type in
`src/content/index.ts`:

```ts
import { Npc } from '@/entities/Npc';

registerEntity(
  'npc.smith',
  (scene, spec) =>
    new Npc(scene, spec.x, spec.y, {
      name: 'Smith',
      lines: ['I fix things.', 'Mostly things I broke.'],
      texture: 'npc-smith',
    }),
);
```

Then the level only needs `{ "type": "npc.smith", "x": 12, "y": 14 }`.

---

## Enemies and other characters

- **Recolour only?** Subclass `Walker` and call `this.setTint(0xff7a9c)`.
  No image and no animation work. See challenge 10.
- **New enemy art?** Copy `Walker` to a new class, pass your texture key to
  `super(...)`, and create your own animation. The `walker-walk` animation is
  hard-wired to the built-in walker strip, so a new enemy needs its own
  animation key.
- **Tiles and objects?** Same rule: load the image in `PreloadScene`, then point
  the entity/tile at the new key. See [ASSETS.md](ASSETS.md).

The included `demo-enemy.png` is a **64×32** two-frame red slime. It is a
complete example of "new enemy art", not just a concept:

```ts
// PreloadScene.preload()
this.load.spritesheet('demo-enemy', 'assets/demo-enemy.png', {
  frameWidth: 32,
  frameHeight: 32,
});
```

```ts
// src/entities/enemies/DemoSlime.ts
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

export class DemoSlime extends Enemy {
  private dir = -1;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, 'demo-enemy', 0);
    this.body.setSize(24, 24).setOffset(4, 6);
    this.points = 150;
    if (!scene.anims.exists('demo-slime-hop')) {
      scene.anims.create({
        key: 'demo-slime-hop',
        frames: [
          { key: 'demo-enemy', frame: 0 },
          { key: 'demo-enemy', frame: 1 },
        ],
        frameRate: 4,
        repeat: -1,
      });
    }
    this.play('demo-slime-hop');
    scene.groups.enemies.add(this);
  }

  protected tick(): void {
    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;
    this.setVelocityX(this.dir * 50);
    this.setFlipX(this.dir > 0);
  }
}
```

Register it in `src/content/index.ts` with
`registerEntity('enemy.slime', (scene, spec) => new DemoSlime(scene, spec.x, spec.y));`
and place `{ "type": "enemy.slime", "x": 20, "y": 14 }` in a level.

---

## Path A — draw in code instead

If you do not want image files at all, edit the drawing functions in
`src/core/textures.ts`:

- `drawHero(ctx)` draws eight frames at `ox = index * 32`.
- `drawNpc(ctx)` draws the single robot NPC.
- `drawWalker(ctx)` draws the two-frame enemy strip.

They use plain Canvas 2D: `fillRect`, paths, gradients, arcs. Change colours,
add a hat, or replace the whole silhouette. Reload and it is in the game. This
is the fastest path for a workshop because there is nothing to export or
preload.

---

## Test it in this order

1. `npm run typecheck` — catches a bad key or a typo in TypeScript.
2. `npm run dev` — open the browser console; a 404 means the file path is wrong.
3. Start a level. Check idle, run, jump, fall, and hurt.
4. Bump an NPC. Check the name label and the bubble.
5. `npm run build` — proves the asset path also works in a production build.

> Files in `public/assets/` are copied into `dist/` by the build. They are not
> bundled or hashed, so the path `assets/hero.png` stays the same in dev and in
> production.

---

## Troubleshooting

| Symptom                             | Likely cause                                           | Fix                                                              |
| ----------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------- |
| Hero is a green/black “missing” box | texture key not loaded, or wrong path                  | check the console 404; use `assets/hero.png`                     |
| Hero loads but never animates       | animation frames point at a missing texture            | confirm `PLAYER_SPEC.texture` matches the `load.spritesheet` key |
| Only the first frame shows          | loaded with `load.image` instead of `load.spritesheet` | use `load.spritesheet` with `frameWidth`/`frameHeight`           |
| Frames look shuffled                | strip order differs from `PLAYER_SPEC.anims`           | reorder the sheet or edit the frame arrays                       |
| Hero sinks or floats                | collision box does not match the art                   | adjust `body.width/height/offsetX/offsetY`; enable debug         |
| NPC is a missing box                | `"texture"` in JSON ≠ preload key                      | make the two strings identical                                   |
| Works in dev, missing after build   | file was outside `public/`                             | move it into `public/assets/`                                    |
| Image is blurry                     | art was upscaled in the editor                         | export at 1×; let the game scale it                              |

If you only remember one thing: **file in `public/assets/`, URL `assets/…`,
then point the texture key at it.**
