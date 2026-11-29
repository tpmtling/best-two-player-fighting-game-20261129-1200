// Stage effects: hit sparks, dust, floating damage text, projectiles and
// screen shake. Pure visual state, no game rules live here.
import { GROUND_Y, MOVES } from './config.js';
import { makeRng } from './rng.js';

export class Effects {
  constructor() {
    this.sparks = [];
    this.dust = [];
    this.texts = [];
    this.projectiles = [];
    this.shake = 0;
    this.rng = makeRng(424242);
  }

  clear() {
    this.sparks = [];
    this.dust = [];
    this.texts = [];
    this.projectiles = [];
    this.shake = 0;
  }

  burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const v = speed * (0.4 + this.rng() * 0.8);
      this.sparks.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
        life: 14 + this.rng() * 10, max: 24, color,
        size: 2 + this.rng() * 3,
      });
    }
  }

  dustAt(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.dust.push({
        x: x + (this.rng() - 0.5) * 40, y: y - this.rng() * 6,
        vx: (this.rng() - 0.5) * 60, vy: -20 - this.rng() * 40,
        life: 18 + this.rng() * 12, max: 30, size: 3 + this.rng() * 5,
      });
    }
  }

  floatText(x, y, text, color, big) {
    this.texts.push({ x, y, text, color, life: big ? 46 : 34, max: 46, big: !!big });
  }

  spawnFireball(owner) {
    const dir = owner.facing;
    this.projectiles.push({
      x: owner.x + dir * (owner.width / 2 + 26),
      y: owner.y - 108,
      vx: dir * MOVES.fireball.projectileSpeed,
      owner,
      damage: MOVES.fireball.damage,
      radius: 22,
      color: owner.def.id === 'cinder' ? '#ff7a1a' : '#37c8ff',
      life: 160,
    });
  }

  update(fighters, game) {
    for (const s of this.sparks) {
      s.x += s.vx * (1 / 60);
      s.y += s.vy * (1 / 60);
      s.vy += 500 * (1 / 60);
      s.life--;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
    for (const d of this.dust) {
      d.x += d.vx * (1 / 60);
      d.y += d.vy * (1 / 60);
      d.life--;
    }
    this.dust = this.dust.filter((d) => d.life > 0);
    for (const t of this.texts) {
      t.y -= 0.9;
      t.life--;
    }
    this.texts = this.texts.filter((t) => t.life > 0);
    for (const p of this.projectiles) {
      p.x += p.vx * (1 / 60);
      p.life--;
      if (this.rng() < 0.6) {
        this.sparks.push({
          x: p.x, y: p.y, vx: -p.vx * 0.05, vy: (this.rng() - 0.5) * 40,
          life: 10, max: 10, color: p.color, size: 2,
        });
      }
      const foe = fighters.find((o) => o !== p.owner);
      if (foe && foe.state !== 'ko' && foe.state !== 'down') {
        const hb = foe.hurtbox();
        if (p.x > hb.x - p.radius && p.x < hb.x + hb.w + p.radius &&
            p.y > hb.y - p.radius && p.y < hb.y + hb.h + p.radius) {
          foe.takeHit('fireball', p.owner, game);
          p.life = 0;
          this.burst(p.x, p.y, p.color, 12, 260);
        }
      }
      if (p.x < 20 || p.x > 1260) p.life = 0;
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0);
    if (this.shake > 0) this.shake *= 0.86;
    if (this.shake < 0.4) this.shake = 0;
  }
}

// Fixed stage dressing, drawn behind the fighters.
export function lanternPositions(rng) {
  const spots = [];
  for (let i = 0; i < 7; i++) {
    spots.push({ x: 60 + i * 180 + rng() * 60, y: 120 + rng() * 60, s: 0.8 + rng() * 0.5, hue: rng() });
  }
  return spots;
}

export function skylineSeed() {
  return 20261129;
}

export { GROUND_Y };
