import { Button } from '@/ui/Button';
import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { levelNumber, WORLDS, type World } from '@/levels/worlds';
import { save } from '@/systems/SaveManager';
import { gameState } from '@/systems/GameState';
import type { LevelDef } from '@/types';

interface Card {
  level: LevelDef;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
  locked: boolean;
}

/**
 * Level select. Shows every level in the world, greys out locked ones, and
 * starts the chosen level. Progression is read from the save file.
 */
export class LevelSelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;
  private instructions!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(): void {
    this.cards = [];
    const theme = resolveTheme('meadow');
    createBackground(this, theme, GAME.WIDTH);

    this.add
      .text(34, 46, 'DECODIFY · Choose a Level', {
        fontFamily: GAME.FONT,
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1b2430',
        strokeThickness: 8,
      })
      .setOrigin(0, 0.5)
      .setName('level-select-title');

    const levels = WORLDS.flatMap((world) => world.levels);
    const unlockedCount = levels.filter((level) => save.isUnlocked(level.id)).length;
    this.instructions = this.add
      .text(
        GAME.WIDTH / 2,
        86,
        unlockedCount === levels.length
          ? 'All levels are unlocked. Choose any stage.'
          : unlockedCount === 1
            ? 'Only Level 1 is open. Beat stages in order, or click Unlock all levels.'
            : `${unlockedCount} of ${levels.length} levels unlocked. Beat the next stage, or click Unlock all levels.`,
        {
          fontFamily: GAME.FONT,
          fontSize: '16px',
          color: '#e6f0ff',
        },
      )
      .setOrigin(0.5)
      .setName('level-lock-instructions');

    let worldIndex = 0;
    for (const world of WORLDS) {
      this.add
        .text(GAME.WIDTH / 2, 122 + worldIndex * 184, world.name, {
          fontFamily: GAME.MONO,
          fontSize: '14px',
          color: '#ffe9a8',
        })
        .setOrigin(0.5);

      world.levels.forEach((level, localIndex) => {
        this.createCard(world, level, localIndex, 210 + worldIndex * 184);
      });
      worldIndex += 1;
    }

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 34,
        '← →  select        ENTER  play        1-9  quick play        U  unlock all        ESC  back',
        { fontFamily: GAME.MONO, fontSize: '13px', color: '#dbe7ff' },
      )
      .setOrigin(0.5);

    this.select(0);

    this.input.keyboard?.on('keydown-LEFT', () => this.move(-1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.move(1));
    this.input.keyboard?.on('keydown-ENTER', () => this.startSelected());
    this.input.keyboard?.on('keydown-SPACE', () => this.startSelected());
    const unlock = () => {
      save.unlockAll(WORLDS.flatMap((world) => world.levels.map((level) => level.id)));
      this.scene.restart();
    };
    if (this.cards.some((card) => card.locked))
      new Button(this, GAME.WIDTH - 158, 46, 'Unlock all levels [U]', {
        width: 248,
        height: 44,
        primary: true,
        onClick: unlock,
      }).setName('unlock-all-levels');
    else
      this.add
        .text(GAME.WIDTH - 34, 46, 'ALL LEVELS UNLOCKED', {
          fontFamily: GAME.MONO,
          fontSize: '14px',
          color: '#7ef2d0',
        })
        .setOrigin(1, 0.5);
    this.input.keyboard?.on('keydown-U', unlock);
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start(SCENES.TITLE));
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const match = /^Digit([1-9])$/.exec(event.code);
      if (!match) return;
      const index = Number(match[1]) - 1;
      if (index < this.cards.length) {
        this.select(index);
        this.startSelected();
      }
    });
  }

  private createCard(world: World, level: LevelDef, localIndex: number, y: number): void {
    const unlocked = save.isUnlocked(level.id);
    const width = 230;
    const height = 138;
    const gap = 34;
    const total = world.levels.length * width + (world.levels.length - 1) * gap;
    const x = GAME.WIDTH / 2 - total / 2 + width / 2 + localIndex * (width + gap);

    const frame = this.add.rectangle(0, 0, width, height, 0x16202e, 0.92).setOrigin(0.5);
    frame.setStrokeStyle(2, 0xffffff, 0.2);

    const number = this.add
      .text(
        0,
        -height / 2 + 8,
        level.difficulty
          ? `LEVEL ${levelNumber(level.id)}  ·  ${level.difficulty.toUpperCase()}`
          : level.id,
        {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: '#9fb4cc',
        },
      )
      .setOrigin(0.5, 0);

    const name = this.add
      .text(0, -14, level.name, {
        fontFamily: GAME.FONT,
        fontSize: '22px',
        color: unlocked ? '#ffffff' : '#7d8ea6',
        align: 'center',
        wordWrap: { width: width - 30 },
      })
      .setOrigin(0.5);

    const best = save.bestFor(level.id);
    const stats = this.add
      .text(0, 22, best ? `best  ${best.coins} coins  ·  ${best.score} pts` : 'not played yet', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#b9c9dd',
        align: 'center',
      })
      .setOrigin(0.5);

    const badge = this.add
      .text(0, height / 2 - 17, unlocked ? 'PLAY' : 'LOCKED', {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        fontStyle: 'bold',
        color: unlocked ? '#7ef2d0' : '#c98a8a',
      })
      .setOrigin(0.5);

    const container = this.add.container(x, y, [frame, number, name, stats, badge]);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    const cardIndex = this.cards.length;
    container.on('pointerover', () => this.select(cardIndex));
    container.on('pointerdown', () => {
      this.select(cardIndex);
      this.startSelected();
    });

    this.cards.push({ level, container, frame, locked: !unlocked });
  }

  private select(index: number): void {
    if (this.cards.length === 0) return;
    this.selected = (index + this.cards.length) % this.cards.length;
    this.cards.forEach((card, i) => {
      const active = i === this.selected;
      card.frame.setStrokeStyle(active ? 3 : 2, active ? 0xffd166 : 0xffffff, active ? 0.95 : 0.2);
      card.frame.setFillStyle(active ? 0x1f2d40 : 0x16202e, 0.94);
    });
  }

  private move(delta: number): void {
    this.select(this.selected + delta);
  }

  private startSelected(): void {
    const card = this.cards[this.selected];
    if (!card) return;

    if (!save.isUnlocked(card.level.id)) {
      this.cameras.main.shake(120, 0.004);
      this.instructions
        .setText(
          `Level ${levelNumber(card.level.id)} is locked. Complete the previous stage or click Unlock all levels.`,
        )
        .setColor('#ffe9a8');
      return;
    }

    gameState.startRun(card.level.id);
    this.scene.start(SCENES.GAME, { levelId: card.level.id });
  }
}
