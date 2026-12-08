import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import { input, type ChallengeAction } from '@/systems/InputManager';
import { gameState } from '@/systems/GameState';
import { Button } from '@/ui/Button';
import { TouchControls } from '@/ui/TouchControls';

/**
 * Heads-up display, running as a parallel scene above the game.
 *
 * It listens to the event bus rather than reaching into GameScene. That keeps
 * the HUD replaceable: delete this file and the game still runs.
 */
export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private toastTimer?: Phaser.Time.TimerEvent;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);

    this.add
      .rectangle(0, 0, GAME.WIDTH, 54, 0x0b1220, 0.5)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    this.add.image(30, 27, TEX.coin).setScrollFactor(0).setDepth(DEPTH.hud);

    this.coinsText = this.add
      .text(48, 27, '', { fontFamily: GAME.FONT, fontSize: '18px', color: '#ffe9a8' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.scoreText = this.add
      .text(136, 27, '', { fontFamily: GAME.MONO, fontSize: '14px', color: '#dbe7ff' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH / 2, 16, level?.name ?? '', {
        fontFamily: GAME.FONT,
        fontSize: '17px',
        color: '#ffffff',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud)
      .setShadow(0, 2, '#00000088', 3);

    this.livesText = this.add
      .text(GAME.WIDTH - 62, 27, '', { fontFamily: GAME.FONT, fontSize: '20px', color: '#ff8ba5' })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH - 24, 27, '❚❚', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    this.toast = this.add
      .text(GAME.WIDTH / 2, 108, '', {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        color: '#ffffff',
        backgroundColor: '#0b1220ed',
        padding: { x: 14, y: 9 },
        align: 'center',
        lineSpacing: 3,
        wordWrap: { width: GAME.WIDTH - 96, useAdvancedWrap: true },
      })
      .setOrigin(0.5, 0)
      .setName('guide-suggestion')
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    if (level?.challenge) {
      const status = this.add
        .text(GAME.WIDTH / 2, 76, '', {
          fontFamily: GAME.MONO,
          fontSize: '14px',
          color: '#e8f4ff',
          backgroundColor: '#111928',
          padding: { x: 8, y: 4 },
          align: 'center',
          wordWrap: { width: GAME.WIDTH - 64 },
        })
        .setOrigin(0.5)
        .setName('challenge-status')
        .setDepth(DEPTH.hud);
      this.unsubscribers.push(
        bus.on('challenge:status', ({ text, urgent }) => {
          status.setText(text).setColor(urgent ? '#fff9b5' : '#ffffff');
          if (level.challenge === 'forge') {
            status
              .setFontSize(16)
              .setColor('#fff8c7')
              .setBackgroundColor('#322044')
              .setStroke('#100818', 2);
          }
          if (level.challenge === 'blackout') {
            status
              .setFontSize(21)
              .setStroke('#100e18', 3)
              .setBackgroundColor(urgent ? '#a31f30' : '#10252c');
            if (urgent) {
              this.tweens.killTweensOf(status);
              status.setScale(1.13);
              this.tweens.add({ targets: status, scale: 1, duration: 240 });
            }
          }
        }),
      );
    }
    this.refreshStats();

    this.unsubscribers.push(
      bus.on('coins:changed', () => this.refreshStats()),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('lives:changed', () => this.refreshStats()),
      bus.on('toast', ({ text }) => this.showToast(text)),
    );

    if (level?.hint) {
      this.time.delayedCall(400, () => this.showToast(level.hint ?? ''));
    }

    // Suggestions have their own upper panel; action controls stay in the
    // bottom row. The shared logical canvas keeps these zones apart at every
    // browser size, including touch devices.
    this.addActionButton(GAME.WIDTH / 2, 'Ask AI [H]', 'guide');
    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);

      if (level?.challenge === 'forge') {
        this.addActionButton(720, 'FLIP [Q]', 'flip');
      } else if (level?.challenge === 'manor') {
        this.addActionButton(720, 'FIRE', 'pulse');
      }
    }

    this.events.once('shutdown', () => {
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.toastTimer?.remove(false);
      this.toastTimer = undefined;
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  private addActionButton(x: number, text: string, action: ChallengeAction): void {
    new Button(this, x, GAME.HEIGHT - 36, text, {
      width: action === 'guide' ? 188 : 128,
      height: 44,
      onClick: () => {
        if (this.scene.isActive(SCENES.GAME)) input.queueAction(action);
      },
    })
      .setName(`action-${action}`)
      .setDepth(DEPTH.hud);
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    this.scoreText.setText(`SCORE ${gameState.score}`);
    const filled = '♥'.repeat(gameState.lives);
    const empty = '♡'.repeat(Math.max(0, 3 - gameState.lives));
    this.livesText.setText(filled + empty);
  }

  private showToast(text: string): void {
    // A late AI answer replaces the local hint. Cancel the previous timer as
    // well as its tween so the earlier hint cannot hide the newer answer.
    this.toastTimer?.remove(false);
    this.toastTimer = undefined;
    this.tweens.killTweensOf(this.toast);
    this.toast.setText(text).setAlpha(0);
    if (!text) return;

    this.tweens.add({
      targets: this.toast,
      alpha: 1,
      duration: 180,
      onComplete: () => {
        this.toastTimer = this.time.delayedCall(
          Math.min(10000, Math.max(5200, text.length * 34)),
          () => {
            this.tweens.add({ targets: this.toast, alpha: 0, duration: 400 });
          },
        );
      },
    });
  }

  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME)) return;
    this.scene.pause(SCENES.GAME);
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelId });
  }
}
