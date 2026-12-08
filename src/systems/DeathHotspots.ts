import { bus } from '@/core/EventBus';
import { gameState } from './GameState';
import type { GameScene } from '@/scenes/GameScene';

export class DeathHotspots {
  private local: Record<string, number> = {};
  private shared: Record<string, number> = {};
  private readyAt = 0;

  private signal = new AbortController();
  private url: string;
  private store: string;
  constructor(private scene: GameScene) {
    this.store = 'decodify.deaths.' + scene.levelDef.id;
    this.url = './api/deaths/' + scene.levelDef.id;
    try {
      this.local = JSON.parse(localStorage.getItem(this.store) ?? '{}') ?? {};
    } catch {}
    void fetch(this.url, { signal: this.signal.signal })
      .then((r) => r.json())
      .then((data) => {
        if (data && typeof data === 'object') this.shared = data;
      })
      .catch(() => {});
    scene.events.once('shutdown', () => this.signal.abort());
  }
  record(): void {
    const bucket = this.bucket();
    this.local[bucket] = (this.local[bucket] ?? 0) + 1;
    try {
      localStorage.setItem(this.store, JSON.stringify(this.local));
    } catch {}
    void fetch(this.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bucket }),
      keepalive: true,
    }).catch(() => {});
  }
  private bucket() {
    return Math.min(99, Math.max(0, Math.floor(this.scene.player.x / 128)));
  }
  async requestHint(stageMoves?: string[]): Promise<void> {
    if (this.scene.time.now < this.readyAt) return;
    this.readyAt = this.scene.time.now + 4500;
    const counts = { ...this.shared };
    for (const [b, n] of Object.entries(this.local)) counts[b] = Math.max(n, counts[b] ?? 0);
    const here = this.bucket();
    const bucket = (counts[here + 1] ?? 0) > (counts[here] ?? 0) ? here + 1 : here;
    const deaths = counts[bucket] ?? 0;
    const hotspot = deaths >= 2 && deaths === Math.max(0, ...Object.values(counts));
    const def = this.scene.levelDef;
    const region = def.map.map((row) => row.slice(bucket * 4, bucket * 4 + 4));
    let move = 'Pause on a safe ledge and time the next jump.';
    if (region.some((row) => row.includes('^')))
      move = 'Jump before the spikes and aim beyond their far edge.';
    else if (def.challenge === 'forge') move = 'Press Q to switch surfaces after a volley passes.';
    else if (def.challenge === 'manor')
      move =
        bucket >= 18
          ? 'Wait for the fireball, jump it, then face the dragon and shoot.'
          : 'Collect spirit orbs before entering the dragon court.';
    else if (def.challenge === 'blackout')
      move = 'Wait for the laser to fade or the ferry to return before crossing.';
    const hints = stageMoves?.slice() ?? [
      move,
      'Land on top of approaching enemies to stomp them.',
    ];
    if (hotspot) hints[0] = move;
    bus.emit('toast', { text: (hotspot ? 'Frequent fall zone · ' : 'Field guide · ') + hints[0] });
    try {
      const r = await fetch('./api/guide', {
        method: 'POST',
        signal: AbortSignal.any([this.signal.signal, AbortSignal.timeout(4500)]),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stage: def.challenge ?? 'starter',
          tile: Math.floor(this.scene.player.x / 32),
          lives: gameState.lives,
          seconds: Math.floor(this.scene.time.now / 1000),
          coins: gameState.levelCoins,
          hints,
          deaths,
        }),
      });
      const d = await r.json();
      if (!this.signal.signal.aborted && [0, 1].includes(d.choice) && typeof d.reason === 'string')
        bus.emit('toast', {
          text: 'Expedition AI · ' + hints[d.choice] + ' ' + d.reason.slice(0, 88),
        });
    } catch {
      /* The local hint has already been shown. */
    }
  }
}
