# Put your character art here

This folder is served at the site root, so a file at `public/assets/hero.png`
is loaded as `assets/hero.png` (never `public/assets/hero.png`).

## Demo characters (already here)

These are real, loadable examples. Open them, study the frame layout, then
replace them with your own art.

| File             | Size   | What it shows                      |
| ---------------- | ------ | ---------------------------------- |
| `demo-hero.png`  | 256×32 | 8-frame hero strip (teal explorer) |
| `demo-npc.png`   | 32×32  | One NPC (green robot)              |
| `demo-enemy.png` | 64×32  | 2-frame enemy strip (red slime)    |

<img src="demo-hero.png" alt="Eight-frame demo hero strip" width="512">

The hero is eight 32×32 frames in the order **idle, run ×4, jump, fall, hurt**.
The enemy is two 32×32 frames. The NPC is a single 32×32 image.

The full annotated guide, including the collision boxes and the load pipeline,
is [`docs/CHARACTERS.md`](../../docs/CHARACTERS.md). To try the demo hero,
uncomment the matching lines in `PreloadScene.preload()` and set
`PLAYER_SPEC.texture` to `'demo-hero'`.

## Hero (the player)

Draw **8 frames of 32×32 side by side** on a transparent background:

```
idle | run | run | run | run | jump | fall | hurt
  0     1     2     3     4     5     6     7
```

Export a **256×32 PNG** named `hero.png`, then in
`src/scenes/BootScene.ts` → `PreloadScene.preload()`:

```ts
this.load.spritesheet('my-hero', 'assets/hero.png', {
  frameWidth: 32,
  frameHeight: 32,
});
```

Finally set `texture: 'my-hero'` in `src/content/player.ts`.

## NPC (any non-player character)

Draw a **32×32 PNG** with a transparent background, for example
`npc-smith.png`. Load it with:

```ts
this.load.image('npc-smith', 'assets/npc-smith.png');
```

Then use it in a level:

```json
{ "type": "npc.keeper", "x": 12, "y": 14, "name": "Smith", "texture": "npc-smith" }
```

## Rules that save time

- Export at **1×**. The game uses `pixelArt: true`; do not upscale in the editor.
- PNG or WebP only, **never JPEG** for sprites.
- Keep the feet near the bottom of the 32×32 frame and leave a little empty space
  around the body so the collision box does not clip.
- Keep the art your own, CC0, or properly licensed. Record the source in
  `docs/ASSETS.md` or a `CREDITS.md`.

Full walkthrough: [`docs/CHARACTERS.md`](../docs/CHARACTERS.md).
