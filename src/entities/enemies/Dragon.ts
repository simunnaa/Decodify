import { DEPTH } from '@/config/game';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';
import {
  DRAGON_COMBAT,
  dragonFlightPoint,
  dragonPatrolPoint,
  dragonPhase,
} from '@/systems/DragonCombat';

const TEXTURE = 'cinder-dragon';

/** An airborne duel boss. Only its fireballs hurt; its wings are scenery. */
export class Dragon extends Enemy {
  static readonly maxHealth = DRAGON_COMBAT.maxHealth;
  arrived = false;
  private flyInElapsed = 0;
  private patrolAge = 0;
  private readonly weakPointArt: Phaser.GameObjects.Arc;
  private readonly hitLabel: Phaser.GameObjects.Text;

  constructor(
    private game: GameScene,
    private home: number,
    private floor: number,
  ) {
    super(game, home, floor, TEXTURE);
    if (!game.anims.exists('dragon-flight'))
      game.anims.create({
        key: 'dragon-flight',
        frames: game.anims.generateFrameNumbers(TEXTURE, { start: 0, end: 11 }),
        frameRate: 12,
        repeat: -1,
      });
    this.play('dragon-flight');
    this.health = Dragon.maxHealth;
    this.points = 2000;

    // Preserve the art's aspect ratio: a 32px hero gives a 192 × 128px dragon.
    this.setScale((game.player.displayHeight * DRAGON_COMBAT.heightMultiplier) / this.height);
    this.setOrigin(0.5, 0.9);
    game.groups.enemies.add(this);
    this.body.setAllowGravity(false);
    this.body.enable = false;
    const entry = dragonFlightPoint(this.home, this.floor, 0);
    this.setPosition(entry.x, entry.y);

    this.weakPointArt = game.add
      .circle(home, floor - 44, DRAGON_COMBAT.weakPointRadius, 0xffce75, 0.18)
      .setStrokeStyle(3, 0xffe9b7)
      .setVisible(false)
      .setDepth(DEPTH.enemies + 1);
    this.hitLabel = game.add
      .text(home, floor - 44, '3/3', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '15px',
        color: '#fff8e8',
        stroke: '#3d254b',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setVisible(false)
      .setDepth(DEPTH.enemies + 2);
    this.once('destroy', () => {
      this.weakPointArt.destroy();
      this.hitLabel.destroy();
    });
    this.updateMarkers(0);
  }

  get weakPoint(): { x: number; y: number } {
    const direction = this.flipX ? 1 : -1;
    return {
      x: this.x + direction * this.displayWidth * 0.14,
      y: this.y - this.displayHeight * 0.3,
    };
  }

  get arrivalProgress(): number {
    return Math.min(1, this.flyInElapsed / DRAGON_COMBAT.flyInDurationMs);
  }

  get mouth(): { x: number; y: number } {
    const direction = this.flipX ? 1 : -1;
    return {
      x: this.x + direction * this.displayWidth * 0.4,
      y: this.y - this.displayHeight * 0.54,
    };
  }

  protected tick(time: number, delta: number): void {
    if (!this.game.player || this.game.player.dead) return;
    this.setFlipX(this.game.player.x > this.x);
    if (!this.arrived) {
      // Active-scene delta keeps both entrance and patrol frozen while paused.
      this.flyInElapsed += delta;
      const point = dragonFlightPoint(this.home, this.floor, this.arrivalProgress);
      this.setPosition(point.x, point.y);
      this.anims.timeScale = 1.35;
      if (this.arrivalProgress < 1) return;
      this.arrived = true;
      this.weakPointArt.setVisible(true);
      this.hitLabel.setVisible(true);
      this.showWeakness();
    } else {
      this.patrolAge += delta * dragonPhase(this.health).animationRate;
      const point = dragonPatrolPoint(this.home, this.floor, this.patrolAge);
      this.setPosition(point.x, point.y);
    }
    this.updateMarkers(time);
  }

  private updateMarkers(time: number): void {
    const point = this.weakPoint;
    const phase = dragonPhase(this.health);
    this.weakPointArt
      .setPosition(point.x, point.y)
      .setFillStyle(phase.glow, 0.23 + Math.sin(time / 220) * 0.07);
    this.hitLabel.setPosition(point.x, point.y).setText(`${this.health}/${Dragon.maxHealth}`);
  }

  private showWeakness(): void {
    const phase = dragonPhase(this.health);
    this.setTint(phase.tint);
    this.anims.timeScale = phase.animationRate;
  }

  override takeHit(): boolean {
    if (!this.alive || !this.arrived) return false;
    // The weapon owns its firing cooldown. Every accurate shot takes one HP;
    // there is no hidden boss shield that silently discards a perfect shot.
    this.health = Math.max(0, this.health - 1);
    this.scene.sound.play('strike', { volume: 0.33 });
    if (this.health === 0) {
      this.kill();
      return true;
    }
    this.showWeakness();
    this.updateMarkers(this.scene.time.now);
    this.setTintFill(0xfff3d8);
    this.scene.time.delayedCall(150, () => {
      if (this.alive) this.showWeakness();
    });
    return false;
  }

  override kill(): void {
    if (!this.alive) return;
    this.weakPointArt.destroy();
    this.hitLabel.destroy();
    super.kill();
  }
}
