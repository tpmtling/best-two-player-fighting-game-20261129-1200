// Deterministic screenshot staging. ?shot=title|fight|special|ko arranges one
// readable scene and freezes the simulation, so the screenshots are real
// renders of the game's own code, stable across runs. Normal play never
// calls this.
import { GROUND_Y } from './config.js';

export function stageShot(game, shot) {
  const { p1, p2, fx } = game;
  game.frozen = true;
  if (shot === 'title') {
    game.mode = 'title';
    game.menuIndex = 0;
    p1.reset(380, 1);
    p2.reset(900, -1);
    p1.state = 'idle';
    p2.state = 'idle';
    fx.clear();
    return;
  }
  if (shot === 'fight') {
    game.mode = 'fight';
    game.round = 1;
    game.timer = 47;
    p1.reset(560, 1);
    p2.reset(648, -1);
    p1.health = 82;
    p2.health = 68;
    p1.meter = 40;
    p2.meter = 55;
    p1.state = 'attack';
    p1.attackId = 'jab';
    p1.attackFrame = 5;
    p1.stateFrame = 5;
    p2.state = 'hit';
    p2.stateFrame = 2;
    p2.lastHitMove = 'jab';
    p2.flash = 0;
    fx.clear();
    fx.burst(636, GROUND_Y - 118, '#ffd23f', 26, 380);
    fx.burst(636, GROUND_Y - 118, '#ff7a1a', 16, 260);
    fx.burst(636, GROUND_Y - 118, '#ffffff', 8, 200);
    fx.floatText(636, GROUND_Y - 180, '6', '#ffd23f', true);
    return;
  }
  if (shot === 'special') {
    game.mode = 'fight';
    game.round = 2;
    game.timer = 33;
    p1.roundsWon = 1;
    p2.roundsWon = 0;
    p1.reset(430, 1);
    p2.reset(770, -1);
    p1.health = 74;
    p2.health = 91;
    p1.meter = 30;
    p2.meter = 100;
    p1.state = 'attack';
    p1.attackId = 'fireball';
    p1.attackFrame = 14;
    p1.stateFrame = 14;
    p2.state = 'block';
    p2.stateFrame = 8;
    fx.clear();
    fx.projectiles.push({
      x: 640, y: GROUND_Y - 108, vx: 430, owner: p1,
      damage: 10, radius: 22, color: '#ff7a1a', life: 160,
    });
    fx.burst(640, GROUND_Y - 108, '#ff7a1a', 8, 160);
    return;
  }
  if (shot === 'ko') {
    game.mode = 'roundEnd';
    game.round = 2;
    game.timer = 12;
    p1.roundsWon = 1;
    p2.roundsWon = 0;
    p1.reset(640, 1);
    p2.reset(820, -1);
    p1.health = 31;
    p2.health = 0;
    p1.meter = 64;
    p2.meter = 20;
    p1.state = 'win';
    p1.stateFrame = 20;
    p2.state = 'down';
    p2.stateFrame = 30;
    game.koBanner = { text: 'K.O.!', sub: 'CINDER TAKES ROUND 2', color: '#ff5a2a' };
    fx.clear();
    fx.burst(820, GROUND_Y - 60, '#ffd23f', 18, 300);
    fx.dustAt(820, GROUND_Y, 8);
    return;
  }
}
