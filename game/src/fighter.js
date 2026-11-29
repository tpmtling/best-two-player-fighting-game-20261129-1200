// Fighter: physics, state machine, attacks, damage and the CPU brain.
// One tick is 1/60s. All hit data comes from config.js MOVES.
import { ARENA_LEFT, ARENA_RIGHT, GROUND_Y, MOVES, MAX_HEALTH, MAX_METER, GRAVITY } from './config.js';
import { makeRng } from './rng.js';

export const HITSTUN = { jab: 12, kick: 16, uppercut: 20, fireball: 14 };

export class Fighter {
  constructor(def, x, facing, isP1) {
    this.def = def;
    this.isP1 = isP1;
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.state = 'idle';
    this.stateFrame = 0;
    this.health = MAX_HEALTH;
    this.meter = 0;
    this.roundsWon = 0;
    this.attackId = null;
    this.attackFrame = 0;
    this.hitDone = false;
    this.grounded = true;
    this.walkPhase = 0;
    this.ai = false;
    this.aiRng = makeRng(isP1 ? 12345 : 98765);
    this.aiTimer = 0;
    this.aiPlan = { left: false, right: false, block: false };
    this.flash = 0;
    this.koPose = 0;
  }

  reset(x, facing) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.state = 'idle';
    this.stateFrame = 0;
    this.health = MAX_HEALTH;
    this.meter = 0;
    this.attackId = null;
    this.hitDone = false;
    this.grounded = true;
    this.flash = 0;
    this.koPose = 0;
  }

  get width() { return this.def.width; }
  get height() { return this.def.height; }
  get busy() { return ['attack', 'hit', 'blockstun', 'down', 'ko', 'win', 'intro'].includes(this.state); }
  get blocking() { return this.state === 'block'; }
  get airborne() { return !this.grounded; }

  // Hurtbox: the body rectangle the opponent's attacks test against.
  hurtbox() {
    const h = this.state === 'down' ? 46 : this.height;
    return { x: this.x - this.width / 2, y: this.y - h, w: this.width, h };
  }

  startAttack(id) {
    this.attackId = id;
    this.attackFrame = 0;
    this.hitDone = false;
    this.state = 'attack';
    this.stateFrame = 0;
    this.vx = 0;
    if (id === 'fireball') this.meter -= MOVES.fireball.meterCost;
  }

  takeHit(move, attacker, game) {
    const m = MOVES[move];
    if (this.state === 'ko' || this.state === 'down') return false;
    this.lastHitMove = move;
    const blocked = this.blocking && this.grounded;
    if (blocked) {
      this.health = Math.max(1, this.health - 1);
      this.state = 'blockstun';
      this.stateFrame = 0;
      this.vx = attacker.facing * 140;
      game.onBlock(this, attacker);
      return 'blocked';
    }
    this.health = Math.max(0, this.health - m.damage);
    this.flash = 6;
    this.vx = attacker.facing * m.pushback;
    if (m.launchVy) {
      this.vy = m.launchVy;
      this.grounded = false;
    }
    if (this.health <= 0) {
      this.state = 'down';
      this.stateFrame = 0;
      this.koPose = 0;
      game.onKo(this, attacker);
    } else {
      this.state = 'hit';
      this.stateFrame = 0;
    }
    game.onHit(this, attacker, move);
    return 'hit';
  }

  // ---- CPU brain: returns a virtual input object each tick ----
  aiInput(opponent) {
    const rng = this.aiRng;
    if (this.aiTimer > 0) {
      this.aiTimer--;
      const plan = this.aiPlan;
      return {
        left: plan.left, right: plan.right, jump: false, block: plan.block,
        jab: false, kick: false, uppercut: false, fireball: false,
      };
    }
    const dist = Math.abs(opponent.x - this.x);
    const dirTo = opponent.x > this.x ? 1 : -1;
    const toward = dirTo === 1 ? 'right' : 'left';
    const away = dirTo === 1 ? 'left' : 'right';
    const plan = { left: false, right: false, block: false };
    let act = {};
    const r = rng();
    if (opponent.state === 'attack' && dist < 190 && r < 0.38) {
      plan.block = true;
      this.aiTimer = 10 + Math.floor(rng() * 10);
    } else if (dist > 230) {
      plan[toward] = true;
      this.aiTimer = 8 + Math.floor(rng() * 14);
      if (this.meter >= 50 && r < 0.22) act = { fireball: true };
      else if (r < 0.05) act = { jump: true };
    } else if (dist > 130) {
      plan[toward] = true;
      this.aiTimer = 6 + Math.floor(rng() * 8);
      if (r < 0.18) act = { kick: true };
      else if (r < 0.26) act = { jab: true };
    } else {
      this.aiTimer = 5 + Math.floor(rng() * 10);
      if (!opponent.grounded && r < 0.3) act = { uppercut: true };
      else if (r < 0.42) act = { jab: true };
      else if (r < 0.62) act = { kick: true };
      else if (r < 0.7 && this.meter >= 50) act = { fireball: true };
      else if (r < 0.78) plan[away] = true;
      else if (r < 0.84) act = { uppercut: true };
    }
    this.aiPlan = plan;
    return {
      left: plan.left, right: plan.right, jump: !!act.jump, block: plan.block,
      jab: !!act.jab, kick: !!act.kick, uppercut: !!act.uppercut, fireball: !!act.fireball,
    };
  }

  update(input, opponent, game) {
    this.stateFrame++;
    if (this.flash > 0) this.flash--;
    if (this.state === 'ko' || this.state === 'win' || this.state === 'intro') {
      if (this.state === 'ko') this.koPose++;
      this._physics();
      return;
    }
    if (this.state === 'down') {
      this._physics();
      return;
    }
    if (this.state === 'hit') {
      const stun = HITSTUN[this.lastHitMove] || 12;
      if (this.stateFrame >= stun) { this.state = 'idle'; this.stateFrame = 0; }
      this._physics();
      return;
    }
    if (this.state === 'blockstun') {
      if (this.stateFrame >= 10) { this.state = 'idle'; this.stateFrame = 0; }
      this._physics();
      return;
    }
    if (this.state === 'attack') {
      const m = MOVES[this.attackId];
      this.attackFrame++;
      const total = m.startup + m.active + m.recovery;
      if (this.attackId === 'fireball' && this.attackFrame === m.startup) {
        game.spawnFireball(this);
        this.hitDone = true;
      }
      if (this.attackFrame >= m.startup && this.attackFrame < m.startup + m.active && !this.hitDone) {
        if (game.tryHit(this, opponent, this.attackId)) this.hitDone = true;
      }
      if (this.attackFrame >= total) {
        if (!this.hitDone && this.attackId !== 'fireball') {
          this.meter = Math.min(MAX_METER, this.meter + m.whiffMeter);
        }
        this.state = 'idle';
        this.stateFrame = 0;
        this.attackId = null;
      }
      this._physics();
      return;
    }
    // Free states: idle / walk / jump / block.
    if (!this.grounded) {
      this.state = 'jump';
    } else if (input.block && this._facingAway(input, opponent)) {
      this.state = 'block';
    } else if (input.left || input.right) {
      this.state = 'walk';
      const dir = input.left ? -1 : 1;
      this.facing = opponent.x >= this.x ? 1 : -1;
      this.x += dir * this.def.walkSpeed * (1 / 60);
      this.walkPhase += 1 / 60;
    } else {
      this.state = 'idle';
      this.facing = opponent.x >= this.x ? 1 : -1;
    }
    if (input.jump && this.grounded) {
      this.vy = this.def.jumpVy;
      this.grounded = false;
      this.state = 'jump';
      game.onJump(this);
    }
    if (this.grounded && !this.busy) {
      if (input.jab) { this.startAttack('jab'); game.onSwing(this, 'jab'); }
      else if (input.kick) { this.startAttack('kick'); game.onSwing(this, 'kick'); }
      else if (input.uppercut) { this.startAttack('uppercut'); game.onSwing(this, 'uppercut'); }
      else if (input.fireball && this.meter >= MOVES.fireball.meterCost) {
        this.startAttack('fireball');
        game.onSwing(this, 'fireball');
      }
    }
    this._physics();
  }

  _facingAway(input, opponent) {
    // Blocking means holding away from the opponent.
    if (opponent.x >= this.x) return input.left;
    return input.right;
  }

  _physics() {
    if (!this.grounded) {
      this.vy += GRAVITY * (1 / 60);
      this.y += this.vy * (1 / 60);
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        this.grounded = true;
        if (this.state === 'jump') { this.state = 'idle'; this.stateFrame = 0; }
      }
    }
    if (this.vx !== 0) {
      this.x += this.vx * (1 / 60);
      this.vx *= 0.86;
      if (Math.abs(this.vx) < 8) this.vx = 0;
    }
    const half = this.width / 2;
    this.x = Math.max(ARENA_LEFT + half, Math.min(ARENA_RIGHT - half, this.x));
  }
}
