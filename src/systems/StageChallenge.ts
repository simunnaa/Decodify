import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { bus } from '@/core/EventBus';
import { Walker } from '@/entities/enemies/Walker';
import { Dragon } from '@/entities/enemies/Dragon';
import type { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import {
  DRAGON_COMBAT,
  dragonAimPoints,
  dragonPhase,
  horizontalCircleHitDistance,
  segmentHitsRect,
  type DragonAimPoint,
  type DragonAttackPattern,
} from '@/systems/DragonCombat';
import type { LevelDef, TilePoint } from '@/types';

const BLACKOUT_SECONDS = 58;

export class StageChallenge {
  private elapsed = 0;
  private keys: Phaser.GameObjects.Text[] = [];
  private door?: Phaser.GameObjects.Rectangle;
  private guards: Phaser.GameObjects.Graphics[] = [];
  private shots: { art: Phaser.GameObjects.Arc; vx: number; vy: number }[] = [];
  private nextVolley = 3800;
  private laserArt: Phaser.GameObjects.Graphics;
  private previousLives = gameState.lives;
  private static echoes = new Map<string, number>();
  private nextFlip = 0;

  private spirit = 3;
  private nextSpirit: number = DRAGON_COMBAT.spiritRechargeMs;
  private nextBreath = 0;
  private duelReady = false;
  private volleyNumber = 0;
  private lastPattern: DragonAttackPattern = 'FAN';
  private breathWarning?: {
    x: number;
    y: number;
    targetX: number;
    targetY: number;
    fireAt: number;
    pattern: DragonAttackPattern;
    targets: DragonAimPoint[];
  };
  private pendingFlames: (DragonAimPoint & { fireAt: number; pattern: DragonAttackPattern })[] = [];
  private flames: { art: Phaser.GameObjects.Arc; vx: number; vy: number; life: number }[] = [];
  private lastWarning = 99;
  private pulseReady = 0;
  private nextHint = 0;
  private lastStatus = '';
  private readonly coinTarget: number;
  private readonly ambushes: TilePoint[];
  private readonly orbs: { x: number; y: number; art: Phaser.GameObjects.Arc; respawnAt: number }[];
  private dragon?: Dragon;
  private arenaWalls: Phaser.GameObjects.Rectangle[] = [];
  private readonly entrance = 74 * 32;
  private readonly farGate = 129 * 32;

  constructor(
    private scene: GameScene,
    private level: LevelDef,
    private hitPlayer: (fromX: number) => void,
    private timeout: () => void,
  ) {
    const points = level.challengePoints;
    const world = (point: TilePoint) => scene.level.tileToWorld(point.x, point.y);
    this.coinTarget = level.objects?.filter(({ type }) => type === 'coin').length ?? 0;
    this.ambushes = (points?.ambushes ?? []).map(world);
    this.orbs = (points?.power ?? []).map((point) => {
      const { x, y } = world(point);
      const art = scene.add
        .circle(x, y, 10, 0xa172ff)
        .setStrokeStyle(3, 0xf5d6ff)
        .setDepth(DEPTH.items);
      scene.tweens.add({ targets: art, scale: 1.24, duration: 620, yoyo: true, repeat: -1 });
      return { x, y, art, respawnAt: 0 };
    });
    if (level.challenge === 'manor') {
      for (const x of [this.entrance, this.farGate]) {
        scene.add.rectangle(x, 304, 14, 352, 0xc79759).setDepth(2);
        scene.add.polygon(x, 122, [0, -24, 17, 0, 0, 24, -17, 0], 0xffdc82).setDepth(3);
      }
      scene.add
        .text(this.entrance - 8, 245, 'SUN GATE  →', {
          fontSize: '20px',
          color: '#fff4b7',
          backgroundColor: '#372c32',
          padding: { x: 8, y: 5 },
        })
        .setOrigin(1, 0.5)
        .setDepth(25);
    }

    this.laserArt = scene.add.graphics().setDepth(DEPTH.hazards);
    if (level.challenge === 'forge') {
      this.keys = [
        [24, 4],
        [52, 14],
      ].map(([x, y]) =>
        scene.add
          .text(x * 32 + 16, y * 32 + 16, '⚿', { fontSize: '32px', color: '#ffe26d' })
          .setOrigin(0.5)
          .setDepth(20),
      );
      this.door = scene.add.rectangle(84 * 32, 290, 20, 420, 0xe98d56, 0.8);
      scene.physics.add.existing(this.door, true);
      scene.physics.add.collider(scene.player, this.door);
      this.guards = [15, 27, 45, 57, 69, 79].map((tile, index) => {
        const art = scene.add
          .graphics()
          .setPosition(tile * 32, index % 2 ? 145 : 463)
          .setDepth(20);
        art
          .fillStyle(0x302438)
          .fillRect(-10, -8, 18, 15)
          .fillRect(-10, 6, 6, 10)
          .fillRect(2, 6, 6, 10);
        art.fillStyle(0xd99b67).fillRoundedRect(-9, -24, 18, 16, 4);
        art.fillStyle(0x91eded).fillRect(-8, -19, 14, 4);
        art.fillStyle(0x9b8390).fillRect(-22, -6, 19, 5);
        art.scaleY = index % 2 ? -1 : 1;
        return art;
      });
    }

    const echo = StageChallenge.echoes.get(level.id);
    if (echo !== undefined)
      scene.add
        .text(echo, 335, '◇ LAST HIT', { color: '#8ef1d4', fontSize: '13px' })
        .setOrigin(0.5);
    this.drawBackdrop();
    scene.events.once('shutdown', () => {
      // No delayed projectile callbacks survive a restart or scene switch.
      this.breathWarning = undefined;
      this.pendingFlames = [];
      this.flames = [];
    });
  }

  update(delta: number): void {
    if (gameState.lives < this.previousLives) {
      StageChallenge.echoes.set(this.level.id, this.scene.player.x);
    }
    this.previousLives = gameState.lives;
    this.frameDelta = delta;
    this.elapsed += delta;

    this.laserArt.clear();
    if (this.level.challenge === 'blackout') this.updateBlackout();
    if (this.level.challenge === 'forge') this.updateForge();
    if (this.level.challenge === 'manor') this.updateManor();
  }

  canFinish(): boolean {
    if (this.level.challenge === 'manor') {
      if (gameState.levelCoins < this.coinTarget) {
        this.notify(
          `Find the remaining ${this.coinTarget - gameState.levelCoins} coins to open the exit.`,
        );
        return false;
      }
      if (!this.dragon || this.dragon.alive) {
        this.notify('Defeat the Dragon to open the exit.');
        return false;
      }
    }
    if (
      this.level.challenge === 'forge' &&
      (this.keys.some((k) => k.visible) || gameState.levelCoins < Math.ceil(this.coinTarget * 0.6))
    )
      return false;
    if (this.level.challenge === 'blackout') {
      const seconds = Math.ceil(BLACKOUT_SECONDS - this.elapsed / 1000);
      if (seconds <= 0) return false;
      gameState.addScore(seconds * 5);
    }
    return true;
  }

  private updateBlackout(): void {
    const seconds = Math.max(0, Math.ceil(BLACKOUT_SECONDS - this.elapsed / 1000));
    this.status(
      `TIME 0:${String(seconds).padStart(2, '0')}   ·   H GUIDE  ·  STOMP +180`,
      seconds <= 12,
    );
    if ([30, 10, 5, 4, 3, 2, 1].includes(seconds) && this.lastWarning !== seconds) {
      this.lastWarning = seconds;
      this.scene.sound.play('alarm', { volume: 0.18 });
      this.notify(seconds + ' seconds left!');
    }
    if (seconds === 0) {
      this.notify("Time's up. Restarting the blackout run.");
      this.timeout();
      return;
    }

    for (const tile of [8, 22, 40, 58, 69]) {
      const x = tile * 32 + 16,
        phase = (this.elapsed + tile * 53) % 2650;
      const active = phase > 1900;
      this.laserArt.lineStyle(
        active ? 8 : 2,
        active ? 0xff4e67 : 0x5af5c0,
        phase < 1350 ? 0.18 : 0.9,
      );
      this.laserArt.lineBetween(x, 250, x, 480);
      if (active && Math.abs(this.scene.player.x - x) < 11 && this.scene.player.body.bottom > 250)
        this.hitPlayer(x);
    }
    const next = this.ambushes[0];
    if (!next || this.scene.player.x < next.x - 220) return;
    this.ambushes.shift();
    const portal = this.scene.add
      .circle(next.x, next.y, 16, 0x7baaff, 0.3)
      .setStrokeStyle(2, 0xb7e4ff);
    this.scene.tweens.add({ targets: portal, scale: 1.6, duration: 500 });
    this.scene.time.delayedCall(500, () => {
      portal.destroy();
      const enemy = new Walker(this.scene, next.x, next.y);
      enemy.speed = 92;
      enemy.points = 180;
      enemy.setTint(0x8dbafc);
    });
  }

  private updateForge(): void {
    const { player } = this.scene;
    if (input.consumeAction('flip') && this.elapsed >= this.nextFlip) {
      player.setFlipY(!player.flipY);
      player.body.setVelocityY(player.flipY ? -160 : 160);
      this.nextFlip = this.elapsed + 350;
      this.scene.sound.play('flip', { volume: 0.22 });
    }
    player.body.setGravityY(player.flipY ? -2 * this.scene.physics.world.gravity.y : 0);
    for (const key of this.keys) {
      if (key.visible && Math.hypot(key.x - player.x, key.y - player.y) < 38) {
        key.setVisible(false);
        gameState.addScore(100);
        this.scene.sound.play('key', { volume: 0.22 });
        this.notify('Airlock key recovered');
      }
    }
    const remaining = this.keys.filter((k) => k.visible).length;
    if (!remaining && gameState.levelCoins >= Math.ceil(this.coinTarget * 0.6) && this.door?.active)
      this.door.destroy();
    if (this.elapsed >= this.nextVolley) {
      this.nextVolley = this.elapsed + 3800;
      for (const guard of this.guards) {
        if (Math.abs(player.x - guard.x) > 520) continue;
        const direction = Math.sign(player.x - guard.x) || 1;
        guard.scaleX = -direction;
        this.scene.sound.play('volley', { volume: 0.09 });
        const diagonal = guard.y < 200 ? 105 : -105;
        this.shots.push({
          art: this.scene.add.circle(guard.x, guard.y, 5, 0x7af8fa).setDepth(24),
          vx: direction * 220,
          vy: diagonal,
        });
        this.shots.push({
          art: this.scene.add.circle(guard.x, guard.y, 6, 0xffd385).setDepth(24),
          vx: direction * 260,
          vy: 0,
        });
      }
    }
    for (const shot of [...this.shots]) {
      shot.art.y += (shot.vy * this.frameDelta) / 1000;
      shot.art.x += (shot.vx * this.frameDelta) / 1000;
      if (Math.hypot(shot.art.x - player.x, shot.art.y - player.y) < 18) {
        this.hitPlayer(shot.art.x);
        shot.art.destroy();
      } else if (
        Math.abs(shot.art.x - player.x) > 650 ||
        this.scene.level.isSolidAt(shot.art.x, shot.art.y)
      )
        shot.art.destroy();
    }
    this.shots = this.shots.filter((s) => s.art.active);
    this.status(
      `${player.flipY ? 'PRESS Q TO RETURN TO FLOOR' : 'PRESS Q TO RUN ON CEILING'}  ·  KEYS ${2 - remaining}/2  ·  COINS ${gameState.levelCoins}/${Math.ceil(this.coinTarget * 0.6)}  ·  H GUIDE`,
      false,
    );
  }

  recordEcho(): void {
    StageChallenge.echoes.set(this.level.id, this.scene.player.x);
  }
  private frameDelta = 0;
  guideMoves(): string[] {
    const tile = Math.floor(this.scene.player.x / 32);
    const hints =
      this.level.challenge === 'blackout'
        ? [
            tile < 36
              ? 'Ride the moving slab across the wide jungle pit.'
              : 'Wait for the red laser to fade before crossing.',
            'The thin bright line warns of the next laser burst.',
          ]
        : this.level.challenge === 'forge'
          ? [
              this.keys[0]?.visible
                ? 'Press Q and run along the ceiling to the gold key near tile 24.'
                : this.keys[1]?.visible
                  ? 'Return to the floor near tile 52 for the second key.'
                  : gameState.levelCoins < Math.ceil(this.coinTarget * 0.6)
                    ? 'Find the remaining coins shown on the HUD to power the airlock.'
                    : 'Both keys and the coin quota are secured. Enter the airlock.',
              'Both surfaces have guards. Flip between their crossing volleys.',
            ]
          : [
              this.spirit === 0
                ? 'One shot recharges every two seconds. Purple orbs restore two immediately.'
                : 'Jump to align with the moving glowing target, then press Space. Three hits win.',
              gameState.levelCoins < this.coinTarget
                ? 'Collect each temple coin before returning to the exit.'
                : 'Fan, then burst: move after the amber targets lock. The wings are harmless.',
            ];
    if (this.level.challenge === 'manor' && !this.dragon)
      hints[0] =
        'Cross the Sun Gate to summon the flying dragon. Three hearts each; wait for its arrival.';
    else if (this.level.challenge === 'manor' && !this.dragon?.arrived)
      hints[0] = 'The dragon is flying in. Save your shots until its glowing target appears.';
    return hints;
  }

  private beginDuel() {
    gameState.startDuel();
    this.spirit = DRAGON_COMBAT.maxSpirit;
    this.nextSpirit = this.elapsed + DRAGON_COMBAT.spiritRechargeMs;
    this.duelReady = false;
    const spawn = this.scene.level.tileToWorld(85, 14);
    this.dragon = new Dragon(this.scene, spawn.x, spawn.y + this.scene.level.tileSize / 2);
    // A patrol may have entered the court while the player explored. Keep the
    // duel fair: ordinary enemies wait outside its sealed, spike-free entrance.
    for (const enemy of this.scene.groups.enemies.getChildren() as Enemy[]) {
      if (enemy !== this.dragon && enemy.alive && enemy.x >= this.entrance - 16)
        enemy.body.reset(
          this.entrance - 64,
          15 * this.scene.level.tileSize - enemy.displayHeight / 2,
        );
    }
    for (const x of [this.entrance, this.farGate]) {
      const wall = this.scene.add.rectangle(x, 260, 14, 540, 0xffcf74, 0.45).setDepth(4);
      this.scene.physics.add.existing(wall, true);
      this.scene.physics.add.collider(this.scene.player, wall);
      this.scene.physics.add.collider(this.scene.groups.enemies, wall);
      this.arenaWalls.push(wall);
    }
    this.scene.cameras.main.flash(250, 255, 195, 100);
    this.scene.sound.play('breath', { volume: 0.25 });
    bus.emit('toast', {
      text: 'The Sun Gate seals. Dragon incoming! Wait for its glowing target.',
    });
  }

  private updateManor(): void {
    const { player } = this.scene;
    if (!this.dragon && player.x >= this.entrance + 28) this.beginDuel();
    if (this.dragon && !this.dragon.alive && this.arenaWalls.length) {
      for (const wall of this.arenaWalls) wall.destroy();
      this.arenaWalls = [];
      this.clearDragonFire();
      this.scene.cameras.main.setFollowOffset(0, 0);
      this.notify(
        'Dragon defeated! The gates are open. Recover any missed coins and reach the exit.',
      );
    }
    if (this.dragon?.alive)
      this.scene.cameras.main.setFollowOffset(player.x < this.dragon.x ? -120 : 120, 0);
    if (this.dragon?.arrived && this.dragon.alive && !this.duelReady) {
      this.duelReady = true;
      this.nextBreath = this.elapsed + DRAGON_COMBAT.openingDelayMs;
      bus.emit('toast', {
        text: 'EXTREME DUEL: jump to aim. Dodge the amber fan, then the burst. Three perfect hits win.',
      });
    }

    // Missed shots can never make the arena unwinnable, even without an orb.
    if (this.elapsed >= this.nextSpirit) {
      this.spirit = Math.min(DRAGON_COMBAT.maxSpirit, this.spirit + 1);
      this.nextSpirit = this.elapsed + DRAGON_COMBAT.spiritRechargeMs;
    }
    for (const orb of this.orbs) {
      const ready = this.elapsed >= orb.respawnAt;
      orb.art.setVisible(ready);
      if (
        !ready ||
        this.spirit >= DRAGON_COMBAT.maxSpirit ||
        Phaser.Math.Distance.Between(player.x, player.y, orb.x, orb.y) > 26
      )
        continue;
      this.spirit = Math.min(DRAGON_COMBAT.maxSpirit, this.spirit + 2);
      orb.respawnAt = this.elapsed + 6000;
      orb.art.setVisible(false);
      this.notify('Spirit power collected: two shots restored.');
    }

    if (input.consumeAction('pulse') && this.elapsed >= this.pulseReady) {
      if (this.dragon?.alive && !this.dragon.arrived)
        this.notify('Dragon approaching. Fire when its glowing target appears.');
      else if (this.spirit > 0) this.firePulse();
      else this.notify('Recharging: one shot every two seconds. Purple orbs also restore shots.');
    }
    this.updateDragonFire();

    const boss = !this.dragon
      ? 'AHEAD: SUN GATE'
      : !this.dragon.arrived
        ? 'DRAGON ENTERING — HOLD FIRE'
        : this.dragon.alive
          ? `YOU ${gameState.lives}/3 · DRAGON ${this.dragon.health}/3 ${dragonPhase(this.dragon.health).name} · ${this.breathWarning?.pattern ?? this.pendingFlames[0]?.pattern ?? (this.flames.length ? this.lastPattern : 'AIM HIGH')}`
          : 'DRAGON DEFEATED';
    this.status(
      `COINS ${gameState.levelCoins}/${this.coinTarget} · ${boss} · SPACE ${this.spirit}`,
      false,
    );
  }

  private clearDragonFire(): void {
    this.breathWarning = undefined;
    this.pendingFlames = [];
    for (const flame of this.flames) flame.art.destroy();
    this.flames = [];
    this.laserArt.clear();
  }

  private updateDragonFire(): void {
    const { player } = this.scene;
    if (!this.dragon?.alive || !this.dragon.arrived || player.dead) {
      this.clearDragonFire();
      return;
    }
    const phase = dragonPhase(this.dragon.health);
    if (
      !this.breathWarning &&
      !this.pendingFlames.length &&
      this.flames.length <= 4 &&
      this.elapsed >= this.nextBreath
    ) {
      const mouth = this.dragon.mouth;
      const pattern: DragonAttackPattern = this.volleyNumber++ % 2 === 0 ? 'FAN' : 'BURST';
      this.lastPattern = pattern;
      const target = { x: player.x, y: player.body.center.y };
      this.breathWarning = {
        ...mouth,
        targetX: target.x,
        targetY: target.y,
        fireAt: this.elapsed + phase.warningMs,
        pattern,
        targets: dragonAimPoints(pattern, mouth, target, player.body.velocity.x),
      };
      this.scene.sound.play('alarm', { volume: 0.15 });
    }
    if (this.breathWarning) {
      const warning = this.breathWarning;
      const mouth = this.dragon.mouth;
      warning.x = mouth.x;
      warning.y = mouth.y;
      for (const target of warning.targets) this.drawAimLine(mouth, target, 0.75);
      if (this.elapsed >= warning.fireAt) {
        this.pendingFlames.push(
          ...warning.targets.map((target) => ({
            ...target,
            pattern: warning.pattern,
            fireAt: this.elapsed + target.delayMs,
          })),
        );
        const lastDelay = Math.max(...warning.targets.map((target) => target.delayMs));
        this.nextBreath = this.elapsed + lastDelay + phase.breathIntervalMs;
        this.breathWarning = undefined;
      }
    }
    const waiting: typeof this.pendingFlames = [];
    for (const shot of this.pendingFlames) {
      const mouth = this.dragon.mouth;
      if (this.elapsed < shot.fireAt) {
        this.drawAimLine(mouth, shot, 0.55);
        waiting.push(shot);
        continue;
      }
      const dx = shot.x - mouth.x;
      const dy = shot.y - mouth.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      this.scene.sound.play('breath', { volume: 0.16 });
      this.flames.push({
        art: this.scene.add.circle(mouth.x, mouth.y, 11, 0xffe093).setDepth(28),
        vx: (dx / distance) * phase.flameSpeed,
        vy: (dy / distance) * phase.flameSpeed,
        life: DRAGON_COMBAT.flameLifetimeMs,
      });
    }
    this.pendingFlames = waiting;
    for (const flame of this.flames) {
      const from = { x: flame.art.x, y: flame.art.y };
      flame.art.x += (flame.vx * this.frameDelta) / 1000;
      flame.art.y += (flame.vy * this.frameDelta) / 1000;
      flame.life -= this.frameDelta;
      const x = flame.art.x;
      const y = flame.art.y;
      const speed = Math.max(1, Math.hypot(flame.vx, flame.vy));
      this.laserArt
        .lineStyle(17, 0xfe5432, 0.78)
        .lineBetween(x, y, x - (flame.vx / speed) * 52, y - (flame.vy / speed) * 52)
        .lineStyle(6, 0xffcb61, 0.9)
        .lineBetween(x, y, x - (flame.vx / speed) * 32, y - (flame.vy / speed) * 32);
      if (segmentHitsRect(from, { x, y }, player.body, 8)) {
        // Existing player invulnerability prevents a burst taking several
        // hearts at once. Each projectile is consumed on its first contact.
        this.hitPlayer(x);
        flame.life = 0;
      }
      if (
        flame.life <= 0 ||
        this.scene.level.isSolidAt(x, y) ||
        x < this.entrance ||
        x > this.farGate ||
        y < 90
      )
        flame.art.destroy();
    }
    this.flames = this.flames.filter((flame) => flame.art.active);
  }

  private drawAimLine(
    mouth: { x: number; y: number },
    target: { x: number; y: number },
    alpha: number,
  ): void {
    this.laserArt
      .lineStyle(2, 0xffbd66, alpha)
      .lineBetween(mouth.x, mouth.y, target.x, target.y)
      .lineStyle(2, 0xffdc8f, alpha)
      .strokeCircle(target.x, target.y, 12);
  }

  private firePulse(): void {
    if (this.dragon?.alive && !this.dragon.arrived) return;
    const { player } = this.scene;
    this.scene.sound.play('pulse', { volume: 0.24 });
    this.spirit -= 1;
    this.pulseReady = this.elapsed + DRAGON_COMBAT.pulseCooldownMs;
    const origin = { x: player.x, y: player.y };
    const candidates = (this.scene.groups.enemies.getChildren() as Enemy[])
      .filter((enemy) => enemy.alive && (!(enemy instanceof Dragon) || enemy.arrived))
      .map((enemy) => ({
        enemy,
        distance: horizontalCircleHitDistance(
          origin,
          player.direction,
          enemy instanceof Dragon ? enemy.weakPoint : enemy,
          enemy instanceof Dragon ? DRAGON_COMBAT.weakPointRadius : 30,
          DRAGON_COMBAT.pulseRange,
        ),
      }))
      .filter(
        (candidate): candidate is { enemy: Enemy; distance: number } => candidate.distance !== null,
      )
      .sort((a, b) => a.distance - b.distance);
    const target = candidates[0]?.enemy;
    let end = player.x + player.direction * (candidates[0]?.distance ?? DRAGON_COMBAT.pulseRange);
    let blocked = false;
    // A pulse is a horizontal shot. It cannot bend into a target or cross walls.
    for (let x = player.x; (end - x) * player.direction > 0; x += player.direction * 8) {
      if (!this.scene.level.isSolidAt(x, player.y)) continue;
      end = x;
      blocked = true;
      break;
    }
    const beam = this.scene.add.graphics().setDepth(DEPTH.effects);
    beam
      .lineStyle(12, 0xb789ff, 0.55)
      .lineBetween(player.x, player.y, end, player.y)
      .lineStyle(3, 0xf5e6ff, 1)
      .lineBetween(player.x, player.y, end, player.y);
    this.scene.tweens.add({
      targets: beam,
      alpha: 0,
      duration: 190,
      onComplete: () => beam.destroy(),
    });
    if (target && !blocked) {
      this.scene.cameras.main.shake(85, 0.003);
      if (target.takeHit()) gameState.addScore(target.points);
      if (target instanceof Dragon) {
        // Current and future attacks both weaken as each accurate hit lands.
        const phase = dragonPhase(target.health);
        for (const flame of this.flames) {
          const speed = Math.max(1, Math.hypot(flame.vx, flame.vy));
          flame.vx = (flame.vx / speed) * phase.flameSpeed;
          flame.vy = (flame.vy / speed) * phase.flameSpeed;
        }
        // A hit slows fire and future patterns, but does not indefinitely
        // postpone an already telegraphed attack or discard the next good shot.
        if (!target.alive) this.clearDragonFire();
        bus.emit('toast', {
          text:
            target.health === 2
              ? 'Perfect hit 1/3! The dragon is weaker: slower fireballs and more time to dodge.'
              : target.health === 1
                ? 'Perfect hit 2/3! The dragon is critically weak. One accurate shot remains.'
                : 'Perfect hit 3/3! Dragon defeated. Recover any missed coins, then reach the exit.',
        });
      }
    } else if (this.dragon?.alive) {
      this.notify(
        'Missed. Jump to the height of the glowing circle, face it, then fire. Shots recharge.',
      );
    }
  }

  private drawBackdrop(): void {
    const art = this.scene.add
      .graphics()
      .setScrollFactor(0.45)
      .setDepth(DEPTH.clouds + 1);
    if (this.level.challenge !== 'blackout') {
      const texture = this.level.challenge === 'forge' ? 'mars' : 'temple';
      this.scene.add
        .tileSprite(0, 0, this.scene.level.widthPx + 960, 540, texture)
        .setOrigin(0)
        .setScrollFactor(0.42)
        .setDepth(DEPTH.clouds + 2);
      return;
    }
    for (let x = 0; x < this.scene.level.widthPx * 0.45 + GAME.WIDTH; x += 112) {
      const h = 115 + ((x * 7) % 133);
      art.fillStyle(0x123d38, 0.9).fillRect(x, 0, 9, h);
      art.fillStyle(0x164941).fillEllipse(x, 30, 180, 110);
      art.fillTriangle(x - 20, 0, x + 50, 0, x + 26, h - 32);
      art.fillStyle(0x8be8af, 0.7).fillCircle(x + 5, h, 3);
    }
  }

  private status(text: string, urgent: boolean): void {
    if (text === this.lastStatus) return;
    this.lastStatus = text;
    bus.emit('challenge:status', { text, urgent });
  }

  private notify(text: string): void {
    if (this.elapsed < this.nextHint) return;
    this.nextHint = this.elapsed + 800;
    bus.emit('toast', { text });
  }
}
