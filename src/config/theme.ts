import type { Theme, ThemeName } from '@/types';

/**
 * Visual themes. A level picks one with `"theme": "cave"`.
 *
 * Colours are plain numbers so you can pass them straight to Phaser.
 * Add a theme here and it is instantly usable in any level JSON.
 */
export const THEMES: Record<ThemeName, Theme> = {
  // TODO(workshop): add your own theme here (challenge 7).
  blackout: {
    sky: 0x071f23,
    hillFar: 0x163c35,
    hillNear: 0x245447,
    cloud: 0x23364c,
    accent: 0x8ae7ff,
    terrainTint: 0x8caac2,
  },
  forge: {
    sky: 0x240c15,
    hillFar: 0x532318,
    hillNear: 0x78351f,
    cloud: 0x663123,
    accent: 0xffb15e,
    terrainTint: 0xe2a379,
  },
  manor: {
    sky: 0x291e24,
    hillFar: 0x584032,
    hillNear: 0x795339,
    cloud: 0x453752,
    accent: 0xbf8bfe,
    terrainTint: 0xb5a1c5,
  },
  meadow: {
    sky: 0x7dc4e8,
    hillFar: 0x9fd39a,
    hillNear: 0x6fb56a,
    cloud: 0xf6fbff,
    accent: 0x3f8f4a,
  },
  cave: {
    sky: 0x191a2b,
    hillFar: 0x2b2d46,
    hillNear: 0x3a3d5c,
    cloud: 0x4b4e73,
    accent: 0x8f7bd8,
  },
  dusk: {
    sky: 0x3b2b57,
    hillFar: 0x5b3f74,
    hillNear: 0x7c4f7e,
    cloud: 0xf0b8a8,
    accent: 0xe38f5c,
  },
};

export function resolveTheme(name?: string): Theme {
  if (name && name in THEMES) return THEMES[name as ThemeName];
  return THEMES.meadow;
}
