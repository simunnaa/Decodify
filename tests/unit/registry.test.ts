import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearRegistry,
  createEntity,
  hasEntity,
  registerEntity,
  registeredTypes,
} from '@/core/Registry';
import type { GameScene } from '@/scenes/GameScene';
import type Phaser from 'phaser';
import type { SpawnSpec } from '@/types';

const scene = {} as GameScene;
const spec: SpawnSpec = { type: 'thing', x: 10, y: 20 };

function fakeObject(): Phaser.GameObjects.GameObject {
  return {} as Phaser.GameObjects.GameObject;
}

describe('entity registry', () => {
  beforeEach(() => clearRegistry());

  it('creates a registered type', () => {
    registerEntity('thing', () => fakeObject());
    expect(hasEntity('thing')).toBe(true);
    expect(createEntity(scene, spec)).not.toBeNull();
  });

  it('lists registered types alphabetically', () => {
    registerEntity('zebra', () => fakeObject());
    registerEntity('apple', () => fakeObject());
    expect(registeredTypes()).toEqual(['apple', 'zebra']);
  });

  it('warns and returns null for unknown types instead of throwing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(createEntity(scene, { type: 'nope', x: 0, y: 0 })).toBeNull();
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it('passes the spec through to the factory', () => {
    const factory = vi.fn(() => fakeObject());
    registerEntity('thing', factory);
    createEntity(scene, spec);
    expect(factory).toHaveBeenCalledWith(scene, spec);
  });
});
