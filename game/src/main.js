// Ember Clash: Lantern Duel — game loop, modes, hit resolution, wiring.
// Modes: title (CPU demo behind the menu) → intro → fight → roundEnd →
// matchEnd. One tick is 1/60s; hitstop freezes the fighters, not the sparks.
import { VIEW_W, VIEW_H, GROUND_Y, ROUND_TIME, ROUNDS_TO_WIN, MAX_METER, MOVES, FIGHTERS } from './config.js';
import { Fighter } from './fighter.js';
import { Effects, lanternPositions } from './stage.js';
import { SoundBank } from './audio.js';
import { Input, PlayerInput, P1_KEYS, P2_KEYS } from './input.js';
import { makeRng } from './rng.js';
import {
  drawBackground, drawFighter, drawEffects, drawHUD, drawBanner,
  drawTitle, drawMatchEnd,
} from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

export class Game {
  constructor() {
    this.input = new Input();
    this.input.attachCanvas(canvas);
    this.p1Input = new PlayerInput(this.input, P1_KEYS);
    this.p2Input = new PlayerInput(this.input, P2_KEYS);
    this.sounds = new SoundBank();
    this.fx = new Effects();
    this.p1 = new Fighter(FIGHTERS.cinder, 420, 1, true);
    this.p2 = new Fighter(FIGHTERS.tide, 860, -1, false);
    this.lanterns = lanternPositions(makeRng(20261129));
    this.mode = 'title';
    this.menuIndex = 0;
    this.playMode = 'cpu'; // 'cpu' | 'local' | 'demo'
    this.round = 1;
    this.timer = ROUND_TIME;
    this.timerAcc = 0;
    this.introTimer = 0;
    this.koTimer = 0;
    this.koBanner = null;
    this.winner = null;
    this.hitstop = 0;
    this.time = 0;
    this.frozen = false;
    this.paused = false;
    this.demoIdle = 0;
    this.p1.ai = false;
    this.p2.ai = true;
    this._demoReset();
  }

  _demoReset() {
    this.p1.reset(420, 1);
    this.p2.reset(860, -1);
    this.p1.roundsWon = 0;
    this.p2.roundsWon = 0;
    this.p1.ai = true;
    this.p2.ai = true;
    this.timer = 99;
    this.fx.clear();
  }

  startMatch(playMode) {
    this.playMode = playMode;
    this.p1.roundsWon = 0;
    this.p2.roundsWon = 0;
    this.round = 1;
    this.p1.ai = playMode === 'demo';
    this.p2.ai = playMode !== 'local';
    this._startRound();
  }

  _startRound() {
    this.p1.reset(420, 1);
    this.p2.reset(860, -1);
    this.p1.ai = this.playMode === 'demo';
    this.p2.ai = this.playMode !== 'local';
    this.timer = ROUND_TIME;
    this.timerAcc = 0;
    this.introTimer = 0;
    this.koTimer = 0;
    this.koBanner = null;
    this.winner = null;
    this.hitstop = 0;
    this.fx.clear();
    this.mode = 'intro';
    this.sounds.round();
  }

  // ---- hooks the Fighter calls ----
  tryHit(attacker, defender, moveId) {
    const m = MOVES[moveId];
    const hb = defender.hurtbox();
    const front = attacker.x + attacker.facing * (attacker.width / 2);
    const reach = front + attacker.facing * m.range;
    const lo = Math.min(front, reach);
    const hi = Math.max(front, reach);
    const overlapX = hi >= hb.x && lo <= hb.x + hb.w;
    const bandTop = attacker.y - m.reachY;
    const bandBottom = attacker.y - 10;
    const overlapY = bandBottom >= hb.y && bandTop <= hb.y + hb.h;
    if (!overlapX || !overlapY) return false;
    const res = defender.takeHit(moveId, attacker, this);
    if (res === 'hit') {
      attacker.meter = Math.min(MAX_METER, attacker.meter + m.meterGain);
      this.hitstop = m.hitstop;
      const cx = attacker.facing === 1 ? Math.max(hb.x, front) : Math.min(hb.x + hb.w, front);
      this.fx.burst(cx, attacker.y - 110, '#ffd23f', 14, 320);
      this.fx.burst(cx, attacker.y - 110, '#ff7a1a', 8, 200);
      this.fx.floatText(cx, attacker.y - 165, String(m.damage), '#ffd23f', moveId === 'uppercut');
      this.fx.shake = moveId === 'kick' || moveId === 'uppercut' ? 7 : 3;
      if (moveId === 'jab') this.sounds.jab();
      else if (moveId === 'kick') this.sounds.kick();
      else this.sounds.uppercut();
    } else if (res === 'blocked') {
      this.hitstop = 2;
      const cx = attacker.facing === 1 ? hb.x : hb.x + hb.w;
      this.fx.burst(cx, attacker.y - 110, '#9fdcff', 8, 200);
      this.fx.floatText(cx, attacker.y - 165, 'BLOCK', '#9fdcff', false);
      this.sounds.block();
    }
    return res !== false;
  }

  onHit(victim, attacker, moveId) {
    if (victim.health <= 0) return;
    this.fx.dustAt(victim.x, GROUND_Y, 3);
  }

  onBlock(victim, attacker) {
    // Chip damage and blockstun are applied in takeHit; this is the feel.
    this.fx.shake = Math.max(this.fx.shake, 1.5);
  }

  onKo(loser, winner) {
    this.koTimer = 80;
    this.koBanner = { text: 'K.O.!', sub: `${winner.def.name} TAKES ROUND ${this.round}`, color: '#ff5a2a' };
    this.winner = winner;
    winner.roundsWon++;
    winner.state = 'win';
    winner.stateFrame = 0;
    winner.attackId = null;
    this.fx.shake = 10;
    this.fx.burst(loser.x, loser.y - 80, '#ffd23f', 22, 380);
    this.sounds.ko();
  }

  onJump(f) {
    this.sounds.jump();
    this.fx.dustAt(f.x, GROUND_Y, 4);
  }

  onSwing(f, moveId) {
    if (moveId === 'fireball') this.sounds.fireball();
    else this.sounds.whiff();
  }

  spawnFireball(f) {
    this.fx.spawnFireball(f);
  }

  _endRoundByTimeout() {
    const w = this.p1.health === this.p2.health ? null
      : (this.p1.health > this.p2.health ? this.p1 : this.p2);
    this.koTimer = 80;
    this.koBanner = { text: 'TIME UP', sub: w ? `${w.def.name} TAKES ROUND ${this.round}` : 'DRAW — ROUND REPLAYED', color: '#ffd23f' };
    if (w) {
      w.roundsWon++;
      this.winner = w;
      const loser = w === this.p1 ? this.p2 : this.p1;
      loser.state = 'down';
      loser.stateFrame = 0;
      w.state = 'win';
      w.stateFrame = 0;
    } else {
      this.winner = null;
    }
    this.sounds.ko();
  }

  _afterRound() {
    const w = this.winner;
    if (w && w.roundsWon >= ROUNDS_TO_WIN) {
      this.mode = 'matchEnd';
      this.sounds.win();
      return;
    }
    if (w) this.round++;
    this._startRound();
  }

  update() {
    this.time += 1 / 60;
    if (this.frozen) return;
    // Global keys.
    if (this.input.hit(['KeyM'])) this.sounds.toggleMute();
    if (this.input.hit(['KeyP']) && (this.mode === 'fight' || this.paused)) {
      this.paused = !this.paused;
    }
    if (this.paused) return;
    if (this.mode === 'title') {
      this.demoIdle++;
      this._updateDemoMenu();
      this._updateFighters(true);
      this.fx.update([this.p1, this.p2], this);
      if (this.p1.health <= 0 || this.p2.health <= 0) this._demoReset();
      if (this.demoIdle > 60 * 45 && this.playMode !== 'demo') {
        this.startMatch('demo');
        this.mode = 'title';
        this.demoIdle = 0;
      }
      return;
    }
    if (this.mode === 'intro') {
      this.introTimer++;
      this._updateFighters(true);
      this.fx.update([this.p1, this.p2], this);
      if (this.introTimer > 130) {
        this.mode = 'fight';
        this.sounds.fight();
      }
      return;
    }
    if (this.mode === 'fight') {
      if (this.hitstop > 0) {
        this.hitstop--;
        this.fx.update([this.p1, this.p2], this);
        return;
      }
      this.timerAcc += 1 / 60;
      if (this.timerAcc >= 1) {
        this.timerAcc -= 1;
        this.timer--;
        if (this.timer <= 0) {
          this.timer = 0;
          this.mode = 'roundEnd';
          this._endRoundByTimeout();
          return;
        }
      }
      this._updateFighters(false);
      this.fx.update([this.p1, this.p2], this);
      if (this.koTimer > 0) {
        this.koTimer--;
        if (this.koTimer === 0) {
          this.mode = 'roundEnd';
          this.koTimer = 90;
        }
      }
      return;
    }
    if (this.mode === 'roundEnd') {
      this._updateFighters(true);
      this.fx.update([this.p1, this.p2], this);
      if (this.koTimer > 0) {
        this.koTimer--;
        if (this.koTimer === 0) this._afterRound();
      }
      return;
    }
    if (this.mode === 'matchEnd') {
      this._updateFighters(true);
      this.fx.update([this.p1, this.p2], this);
      if (this.input.hit(['Enter', 'NumpadEnter'])) {
        this.sounds.select();
        this.startMatch(this.playMode === 'demo' ? 'cpu' : this.playMode);
      } else if (this.input.hit(['Escape'])) {
        this.sounds.select();
        this.mode = 'title';
        this._demoReset();
      }
    }
  }

  _updateDemoMenu() {
    const up = this.input.hit(['ArrowUp', 'KeyW']);
    const down = this.input.hit(['ArrowDown', 'KeyS']);
    if (up) { this.menuIndex = (this.menuIndex + 2) % 3; this.sounds.select(); }
    if (down) { this.menuIndex = (this.menuIndex + 1) % 3; this.sounds.select(); }
    const choose = (i) => {
      this.menuIndex = i;
      this.sounds.select();
      this.sounds.unlock();
      this.startMatch(i === 0 ? 'cpu' : i === 1 ? 'local' : 'demo');
      if (i === 2) this.mode = 'title';
    };
    if (this.input.hit(['Enter', 'NumpadEnter', 'Space'])) choose(this.menuIndex);
    if (this.input.hit(['Digit1'])) choose(0);
    if (this.input.hit(['Digit2'])) choose(1);
    if (this.input.hit(['Digit3'])) choose(2);
    if (this.input.mouse.clicked) {
      const { x, y } = this.input.mouse;
      for (let i = 0; i < 3; i++) {
        if (x > VIEW_W / 2 - 260 && x < VIEW_W / 2 + 260 && y > 350 + i * 56 - 36 && y < 350 + i * 56 + 12) {
          choose(i);
          break;
        }
      }
    }
    if (this.input.hit(['Escape'])) { this.demoIdle = 0; }
  }

  _updateFighters(frozenInputs) {
    const none = { left: false, right: false, jump: false, block: false, jab: false, kick: false, uppercut: false, fireball: false };
    const in1 = frozenInputs ? none : (this.p1.ai ? this.p1.aiInput(this.p2) : this._readHuman(this.p1Input, this.p1, this.p2));
    const in2 = frozenInputs ? none : (this.p2.ai ? this.p2.aiInput(this.p1) : this._readHuman(this.p2Input, this.p2, this.p1));
    this.p1.update(in1, this.p2, this);
    this.p2.update(in2, this.p1, this);
    // Keep fighters from standing inside each other.
    const minGap = (this.p1.width + this.p2.width) / 2 - 6;
    const gap = this.p2.x - this.p1.x;
    if (Math.abs(gap) < minGap && this.p1.grounded && this.p2.grounded) {
      const push = (minGap - Math.abs(gap)) / 2;
      const dir = gap >= 0 ? 1 : -1;
      this.p1.x -= dir * push;
      this.p2.x += dir * push;
    }
  }

  _readHuman(pi, self, foe) {
    return {
      left: pi.left, right: pi.right, jump: pi.jump, block: pi.block,
      jab: pi.jab, kick: pi.kick, uppercut: pi.uppercut, fireball: pi.fireball,
    };
  }

  render() {
    ctx.save();
    if (this.fx.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.fx.shake, (Math.random() - 0.5) * this.fx.shake);
    }
    drawBackground(ctx, this.lanterns, this.time * 1000);
    // Draw the fighter further back first (lower y = further).
    const order = this.p1.y <= this.p2.y ? [this.p1, this.p2] : [this.p2, this.p1];
    for (const f of order) drawFighter(ctx, f);
    drawEffects(ctx, this.fx);
    ctx.restore();
    if (this.mode === 'title') {
      drawHUD(ctx, this);
      drawTitle(ctx, this, this.time * 1000);
      return;
    }
    if (this.mode === 'intro') {
      drawHUD(ctx, this);
      const t = this.introTimer;
      if (t < 90) drawBanner(ctx, `ROUND ${this.round}`, `${this.p1.def.name}  vs  ${this.p2.def.name}`, '#fff');
      else drawBanner(ctx, 'FIGHT!', '', '#ffd23f');
      return;
    }
    if (this.mode === 'fight' || this.mode === 'roundEnd') {
      drawHUD(ctx, this);
      if (this.mode === 'roundEnd' && this.koBanner) {
        drawBanner(ctx, this.koBanner.text, this.koBanner.sub, this.koBanner.color);
      } else if (this.mode === 'fight' && this.koBanner && this.koTimer > 0) {
        drawBanner(ctx, this.koBanner.text, this.koBanner.sub, this.koBanner.color);
      }
      return;
    }
    if (this.mode === 'matchEnd') {
      drawHUD(ctx, this);
      drawMatchEnd(ctx, this);
    }
    if (this.paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      drawBanner(ctx, 'PAUSED', 'press P to resume', '#fff');
    }
  }

  tick() {
    this.update();
    this.render();
    this.input.endTick();
  }
}

const game = new Game();
// Debug hook for automated smoke tests (not part of the game itself).
window.__emberClash = {
  state: () => ({
    mode: game.mode,
    round: game.round,
    timer: Math.round(game.timer),
    p1Health: game.p1.health,
    p2Health: game.p2.health,
    p1State: game.p1.state,
    p2State: game.p2.state,
    p1x: Math.round(game.p1.x),
    p2x: Math.round(game.p2.x),
    paused: game.paused,
    errors: window.__emberErrors || [],
  }),
};
window.addEventListener('error', (e) => {
  (window.__emberErrors = window.__emberErrors || []).push(String(e.message));
});
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') || '7');
  game.lanterns = lanternPositions(makeRng(seed));
  stageShot(game, shot);
  // Full-bleed capture: hide the hint line so the canvas fills the window.
  const hint = document.querySelector('.hint');
  if (hint) hint.remove();
  const main = document.querySelector('main');
  if (main) { main.style.minHeight = '0'; main.style.gap = '0'; main.style.justifyContent = 'flex-start'; }
  canvas.style.width = '1280px';
  canvas.style.height = '720px';
  canvas.style.border = 'none';
  canvas.style.borderRadius = '0';
  canvas.style.boxShadow = 'none';
  // One still frame, then keep rendering it.
  game.render();
} else {
  let last = performance.now();
  let acc = 0;
  const loop = (now) => {
    acc += Math.min(100, now - last);
    last = now;
    while (acc >= 1000 / 60) {
      game.tick();
      acc -= 1000 / 60;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  // Audio needs a user gesture; unlock on first interaction.
  window.addEventListener('pointerdown', () => game.sounds.unlock(), { once: true });
  window.addEventListener('keydown', () => game.sounds.unlock(), { once: true });
}
