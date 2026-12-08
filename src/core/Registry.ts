import type Phaser from 'phaser';
import type { GameScene } from '@/scenes/GameScene';
import type { SpawnSpec } from '@/types';

/**
 * The entity registry.
 *
 * Level JSON refers to objects by string: `{ "type": "enemy.walker", ... }`.
 * A factory is registered for each string, so adding a new enemy is:
 *
 *   1. write a class
 *   2. call `registerEntity('enemy.slime', (scene, spec) => new Slime(...))`
 *   3. use `"type": "enemy.slime"` in any level
 *
 * No loader changes, no switch statements. See src/content/index.ts.
 */
export type EntityFactory = (scene: GameScene, spec: SpawnSpec) => Phaser.GameObjects.GameObject;

const factories = new Map<string, EntityFactory>();

export function registerEntity(type: string, factory: EntityFactory): void {
  if (factories.has(type) && import.meta.env?.DEV) {
    console.warn(`[registry] "${type}" was registered twice; the last one wins.`);
  }
  factories.set(type, factory);
}

export function hasEntity(type: string): boolean {
  return factories.has(type);
}

export function registeredTypes(): string[] {
  return [...factories.keys()].sort();
}

/**
 * Build an object from a spawn spec. Unknown types are warned about (and
 * skipped) rather than crashing the level — a participant typo should never
 * make the game unplayable.
 */
export function createEntity(
  scene: GameScene,
  spec: SpawnSpec,
): Phaser.GameObjects.GameObject | null {
  const factory = factories.get(spec.type);
  if (!factory) {
    console.warn(
      `[registry] Unknown object type "${spec.type}". ` +
        `Register it in src/content/index.ts (registered: ${registeredTypes().join(', ')})`,
    );
    return null;
  }
  return factory(scene, spec);
}

/** Tests only. */
export function clearRegistry(): void {
  factories.clear();
}
