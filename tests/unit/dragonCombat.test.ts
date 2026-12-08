import { describe, expect, it } from 'vitest';
import {
  DRAGON_COMBAT,
  dragonAimPoints,
  dragonFlightPoint,
  dragonPatrolPoint,
  dragonPhase,
  horizontalCircleHitDistance,
  segmentHitsRect,
} from '../../src/systems/DragonCombat';

describe('three-hit dragon duel', () => {
  it('arrives on a curve and keeps its smaller moving target within normal jump reach', () => {
    expect(32 * DRAGON_COMBAT.heightMultiplier).toBe(128);
    expect(dragonFlightPoint(2700, 480, 0)).toEqual({ x: 3220, y: 150 });
    expect(dragonFlightPoint(2700, 480, 1)).toEqual({ x: 2700, y: 432 });
    expect(dragonFlightPoint(2700, 480, 2)).toEqual(dragonFlightPoint(2700, 480, 1));
    const midpoint = dragonFlightPoint(2700, 480, 0.5);
    expect(midpoint.x).toBeGreaterThan(2700);
    expect(midpoint.x).toBeLessThan(3220);
    expect(midpoint.y).toBeGreaterThan(150);
    expect(midpoint.y).toBeLessThan(432);
    for (let time = 0; time < 10_000; time += 80) {
      const patrol = dragonPatrolPoint(2700, 480, time);
      const targetY = patrol.y - 32 * DRAGON_COMBAT.heightMultiplier * 0.3;
      expect(targetY).toBeGreaterThan(356);
      expect(targetY).toBeLessThan(467);
      expect(
        horizontalCircleHitDistance(
          { x: 2400, y: 467 },
          1,
          { x: patrol.x, y: targetY },
          DRAGON_COMBAT.weakPointRadius,
          DRAGON_COMBAT.pulseRange,
        ),
      ).toBeNull();
    }
  });

  it('telegraphs a three-ray fan and a delayed burst using fixed snapshot targets', () => {
    const mouth = { x: 2800, y: 350 };
    const target = { x: 2500, y: 467 };
    const fan = dragonAimPoints('FAN', mouth, target);
    expect(fan).toHaveLength(3);
    expect(fan[1].x).toBeCloseTo(target.x);
    expect(fan[1].y).toBeCloseTo(target.y);
    expect(new Set(fan.map((point) => point.y)).size).toBe(3);
    const burst = dragonAimPoints('BURST', mouth, target, 1000);
    expect(burst).toHaveLength(2);
    expect(burst[1].delayMs).toBe(DRAGON_COMBAT.burstSpacingMs);
    expect(burst[1].x - burst[0].x).toBe(95);
    target.x = 3000;
    target.y = 360;
    expect(burst[0]).toEqual({ x: 2500, y: 467, delayMs: 0 });
  });

  it('weakens its attacks and animation after the first and second hits', () => {
    const strong = dragonPhase(DRAGON_COMBAT.maxHealth);
    const weak = dragonPhase(DRAGON_COMBAT.maxHealth - 1);
    const critical = dragonPhase(DRAGON_COMBAT.maxHealth - 2);
    const defeated = dragonPhase(DRAGON_COMBAT.maxHealth - 3);
    expect([strong.name, weak.name, critical.name, defeated.name]).toEqual([
      'STRONG',
      'WEAKENED',
      'CRITICAL',
      'DEFEATED',
    ]);
    expect(weak.flameSpeed).toBeLessThan(strong.flameSpeed);
    expect(critical.flameSpeed).toBeLessThan(weak.flameSpeed);
    expect(weak.breathIntervalMs).toBeGreaterThan(strong.breathIntervalMs);
    expect(critical.breathIntervalMs).toBeGreaterThan(weak.breathIntervalMs);
    expect(weak.warningMs).toBeGreaterThan(strong.warningMs);
    expect(critical.warningMs).toBeGreaterThan(weak.warningMs);
    expect(critical.animationRate).toBeLessThan(weak.animationRate);
    expect(weak.animationRate).toBeLessThan(strong.animationRate);
    expect(critical.flameSpeed).toBeGreaterThanOrEqual(350);
    expect(DRAGON_COMBAT.openingDelayMs + strong.warningMs).toBeLessThan(
      DRAGON_COMBAT.pulseCooldownMs * 2,
    );
  });

  it('requires a horizontal shot to intersect the target in the facing direction', () => {
    const origin = { x: 0, y: 100 };
    const target = { x: 200, y: 100 };
    expect(horizontalCircleHitDistance(origin, 1, target, 36, 720)).toBe(164);
    expect(horizontalCircleHitDistance(origin, -1, target, 36, 720)).toBeNull();
    expect(horizontalCircleHitDistance(origin, 1, { x: 200, y: 137 }, 36, 720)).toBeNull();
    expect(horizontalCircleHitDistance(origin, 1, { x: 800, y: 100 }, 36, 720)).toBeNull();
  });

  it('accepts accurate left-facing, edge and close-range shots', () => {
    expect(horizontalCircleHitDistance({ x: 300, y: 100 }, -1, { x: 100, y: 100 }, 36, 720)).toBe(
      164,
    );
    expect(horizontalCircleHitDistance({ x: 0, y: 100 }, 1, { x: 200, y: 136 }, 36, 720)).toBe(200);
    expect(horizontalCircleHitDistance({ x: 200, y: 100 }, 1, { x: 200, y: 100 }, 36, 720)).toBe(0);
  });

  it('detects a fireball crossing the player between rendered frames', () => {
    const player = { left: 100, right: 116, top: 200, bottom: 224 };
    expect(segmentHitsRect({ x: 50, y: 212 }, { x: 180, y: 212 }, player, 8)).toBe(true);
    expect(segmentHitsRect({ x: 108, y: 100 }, { x: 108, y: 300 }, player, 8)).toBe(true);
    expect(segmentHitsRect({ x: 50, y: 180 }, { x: 180, y: 180 }, player, 8)).toBe(false);
    expect(segmentHitsRect({ x: 108, y: 212 }, { x: 108, y: 212 }, player, 8)).toBe(true);
  });
});
