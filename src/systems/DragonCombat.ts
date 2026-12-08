/** Framework-free rules shared by the boss, its projectiles and focused tests. */
export const DRAGON_COMBAT = {
  maxHealth: 3,
  heightMultiplier: 4,
  weakPointRadius: 22,
  pulseRange: 720,
  pulseCooldownMs: 650,
  maxSpirit: 6,
  spiritRechargeMs: 2000,
  flyInDurationMs: 1800,
  openingDelayMs: 120,
  burstSpacingMs: 260,
  flameLifetimeMs: 3200,
} as const;

export type DragonAttackPattern = 'FAN' | 'BURST';
export interface DragonAimPoint {
  x: number;
  y: number;
  delayMs: number;
}

/** Curved entrance from the upper-right, ending exactly at the patrol origin. */
export function dragonFlightPoint(home: number, floor: number, progress: number) {
  const p = Math.max(0, Math.min(1, progress));
  const t = 1 - (1 - p) * (1 - p);
  const remaining = 1 - t;
  return {
    x: remaining * remaining * (home + 520) + 2 * remaining * t * (home + 100) + t * t * home,
    y: remaining * remaining * 150 + 2 * remaining * t * 210 + t * t * (floor - 48),
  };
}

/** The target remains reachable with the starter's ordinary jump. */
export function dragonPatrolPoint(home: number, floor: number, activeAgeMs: number) {
  return {
    x: home + Math.sin(activeAgeMs / 850) * 100,
    y: floor - 48 + Math.sin(activeAgeMs / 470) * 32,
  };
}

/** Every endpoint is snapshotted once; moving after the warning is counterplay. */
export function dragonAimPoints(
  pattern: DragonAttackPattern,
  mouth: { x: number; y: number },
  target: { x: number; y: number },
  targetVelocityX = 0,
): DragonAimPoint[] {
  if (pattern === 'BURST')
    return [
      { ...target, delayMs: 0 },
      {
        x: target.x + Math.max(-95, Math.min(95, targetVelocityX * 0.35)),
        y: target.y,
        delayMs: DRAGON_COMBAT.burstSpacingMs,
      },
    ];
  const angle = Math.atan2(target.y - mouth.y, target.x - mouth.x);
  const distance = Math.max(140, Math.hypot(target.x - mouth.x, target.y - mouth.y));
  return [-0.18, 0, 0.18].map((offset) => ({
    x: mouth.x + Math.cos(angle + offset) * distance,
    y: mouth.y + Math.sin(angle + offset) * distance,
    delayMs: 0,
  }));
}

export function dragonPhase(health: number) {
  if (health >= 3)
    return {
      name: 'STRONG',
      tint: 0xffffff,
      animationRate: 1,
      warningMs: 650,
      breathIntervalMs: 850,
      flameSpeed: 500,
      glow: 0xffce75,
    };
  if (health === 2)
    return {
      name: 'WEAKENED',
      tint: 0xd9ac9c,
      animationRate: 0.72,
      warningMs: 750,
      breathIntervalMs: 1000,
      flameSpeed: 450,
      glow: 0xffa76c,
    };
  return {
    name: health === 1 ? 'CRITICAL' : 'DEFEATED',
    tint: 0x9f86ba,
    animationRate: 0.45,
    warningMs: 850,
    breathIntervalMs: 1200,
    flameSpeed: 400,
    glow: 0xc2a0ff,
  };
}

/** First intersection of a horizontal shot with a circular target, in pixels. */
export function horizontalCircleHitDistance(
  origin: { x: number; y: number },
  direction: number,
  target: { x: number; y: number },
  radius: number,
  range: number,
): number | null {
  const dy = target.y - origin.y;
  if (Math.abs(dy) > radius || (direction !== -1 && direction !== 1)) return null;
  const halfChord = Math.sqrt(radius * radius - dy * dy);
  const ahead = (target.x - origin.x) * direction;
  const near = ahead - halfChord;
  if (ahead + halfChord < 0 || near > range) return null;
  return Math.max(0, near);
}

/** Swept projectile collision: a fast fireball cannot skip a small player body. */
export function segmentHitsRect(
  from: { x: number; y: number },
  to: { x: number; y: number },
  rect: { left: number; right: number; top: number; bottom: number },
  radius = 0,
): boolean {
  let near = 0;
  let far = 1;
  for (const [start, end, low, high] of [
    [from.x, to.x, rect.left - radius, rect.right + radius],
    [from.y, to.y, rect.top - radius, rect.bottom + radius],
  ]) {
    const change = end - start;
    if (Math.abs(change) < 0.00001) {
      if (start < low || start > high) return false;
      continue;
    }
    const first = (low - start) / change;
    const last = (high - start) / change;
    near = Math.max(near, Math.min(first, last));
    far = Math.min(far, Math.max(first, last));
    if (near > far) return false;
  }
  return true;
}
