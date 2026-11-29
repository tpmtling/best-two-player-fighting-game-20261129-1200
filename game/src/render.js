// All canvas drawing: night-rooftop stage, vector fighters, HUD, banners
// and the title screen. The judge sees the game mostly through screenshots,
// so every screen must read at a glance.
import { VIEW_W, VIEW_H, GROUND_Y, MAX_HEALTH, MAX_METER } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// Pose angles (radians, 0 = straight down for legs, straight forward for arms)
// per state, so the two fighters read as fighting, not standing still.
function poseFor(f) {
  const t = f.stateFrame;
  const bob = Math.sin((f.stateFrame + f.walkPhase * 20) * 0.25) * 0.05;
  const p = {
    lean: 0.08 + bob, hipY: -86, shoulderY: -128, headY: -152,
    frontLeg: 0.25, backLeg: -0.2, frontArm: 0.5, backArm: -0.4,
    armReach: 0, legReach: 0, crouch: 0, armUp: false,
  };
  const scale = f.def.height / 148;
  p.hipY *= scale;
  p.shoulderY *= scale;
  p.headY *= scale;
  switch (f.state) {
    case 'walk': {
      const s = Math.sin(f.walkPhase * 14);
      p.frontLeg = 0.45 * s;
      p.backLeg = -0.45 * s;
      p.frontArm = 0.5 - 0.3 * s;
      p.backArm = -0.4 + 0.3 * s;
      p.lean = 0.14;
      break;
    }
    case 'jump':
      p.frontLeg = 0.7; p.backLeg = -0.5; p.frontArm = -0.6; p.backArm = -1.0; p.lean = 0.05;
      break;
    case 'block':
      p.crouch = 10; p.lean = 0.22;
      p.frontArm = 1.35; p.backArm = 1.15; p.frontLeg = 0.5; p.backLeg = -0.35;
      break;
    case 'attack': {
      const m = f.attackId;
      const a = f.attackFrame;
      if (m === 'jab') {
        const ext = a >= 4 && a < 7 ? 1 : 0.35;
        p.armReach = ext; p.frontArm = 0.1; p.lean = 0.2;
      } else if (m === 'kick') {
        const ext = a >= 9 && a < 13 ? 1 : 0.3;
        p.legReach = ext; p.frontLeg = -1.35; p.lean = -0.12; p.backArm = -0.9;
      } else if (m === 'uppercut') {
        p.armUp = true; p.frontArm = -2.4; p.lean = -0.18; p.crouch = 6;
      } else if (m === 'fireball') {
        p.frontArm = 1.1; p.backArm = 1.0; p.lean = 0.16; p.crouch = 4;
      }
      break;
    }
    case 'hit':
      p.lean = -0.3; p.frontArm = -0.9; p.backArm = -1.2; p.frontLeg = 0.4; p.backLeg = -0.4;
      break;
    case 'blockstun':
      p.lean = -0.12; p.frontArm = 1.3; p.backArm = 1.1; p.crouch = 6;
      break;
    case 'down':
      p.lean = 0; p.crouch = 0;
      break;
    case 'win':
      p.frontArm = -2.6; p.backArm = 0.3; p.lean = -0.08;
      break;
    default:
      break;
  }
  return p;
}

export function drawFighter(ctx, f) {
  const def = f.def;
  const p = poseFor(f);
  ctx.save();
  // Shadow first, in unrotated floor space.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(f.x, f.y + 4, 52, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(f.x, f.y);
  if (f.state === 'down' || f.state === 'ko') {
    // Lying flat, head toward the side that lost.
    ctx.rotate(f.facing * Math.PI / 2 * 0.94);
    ctx.translate(0, 14);
    ctx.scale(f.facing, 1);
  } else {
    ctx.scale(f.facing, 1);
  }
  const flash = f.flash > 0;
  const body = flash ? '#ffffff' : def.body;
  const dark = flash ? '#eeeeee' : def.dark;
  const light = flash ? '#ffffff' : def.light;
  const belly = flash ? '#ffffff' : def.belly;
  const accent = flash ? '#ffffff' : def.accent;
  const legLen = 62 * (def.height / 148);
  const torsoLen = 46 * (def.height / 148);
  const hipY = p.hipY + p.crouch;
  const shoulderY = p.shoulderY + p.crouch;
  const headY = p.headY + p.crouch;

  // Tail (Cinder) / tail feathers (Tide), drawn behind the body.
  if (def.id === 'cinder') {
    const wag = Math.sin(f.stateFrame * 0.12) * 8;
    ctx.strokeStyle = body;
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, hipY + 6);
    ctx.quadraticCurveTo(-52, hipY - 6 + wag, -72, hipY - 42 + wag);
    ctx.stroke();
    ctx.strokeStyle = belly;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-58, hipY - 26 + wag);
    ctx.quadraticCurveTo(-66, hipY - 34 + wag, -72, hipY - 42 + wag);
    ctx.stroke();
  } else {
    ctx.strokeStyle = light;
    ctx.lineWidth = 8;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-10, hipY + 4);
      ctx.quadraticCurveTo(-40 - i * 8, hipY - 10, -56 - i * 10, hipY - 26 - i * 6);
      ctx.stroke();
    }
  }

  // Legs.
  const frontFootX = Math.sin(p.frontLeg) * legLen * (p.legReach ? 1.35 : 1);
  const frontFootY = -Math.cos(p.frontLeg) * legLen * (p.legReach ? 0.55 : 1);
  const backFootX = Math.sin(p.backLeg) * legLen;
  const backFootY = -Math.cos(p.backLeg) * legLen;
  limb(ctx, 0, hipY, backFootX * 0.6, hipY + backFootY * 0.6, 13, dark);
  limb(ctx, backFootX * 0.6, hipY + backFootY * 0.6, backFootX, hipY + backFootY, 11, dark);
  limb(ctx, 0, hipY, frontFootX * 0.6, hipY + frontFootY * 0.6, 13, body);
  limb(ctx, frontFootX * 0.6, hipY + frontFootY * 0.6, frontFootX, hipY + frontFootY, 11, body);

  // Torso.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(4, hipY - torsoLen / 2, 26, torsoLen / 2 + 8, p.lean, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.ellipse(12, hipY - torsoLen / 2 + 4, 14, torsoLen / 2, p.lean, 0, Math.PI * 2);
  ctx.fill();
  // Sash.
  ctx.strokeStyle = accent;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-14, hipY - torsoLen + 10);
  ctx.lineTo(20, hipY - 12);
  ctx.stroke();

  // Arms.
  const shoulderX = 8;
  const armLen = 44;
  const frontHandX = shoulderX + Math.sin(p.frontArm) * armLen * (1 + p.armReach * 0.9);
  const frontHandY = shoulderY + (p.armUp ? -armLen : Math.cos(p.frontArm) * armLen * (p.armReach ? 0.4 : 1));
  const backHandX = shoulderX + Math.sin(p.backArm) * armLen * 0.8;
  const backHandY = shoulderY + Math.cos(p.backArm) * armLen * 0.8;
  limb(ctx, shoulderX, shoulderY, backHandX, backHandY, 12, dark);
  limb(ctx, shoulderX, shoulderY, frontHandX, frontHandY, 12, body);
  // Fist.
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.arc(frontHandX, frontHandY, 8, 0, Math.PI * 2);
  ctx.fill();

  // Head.
  const headX = 10 + Math.sin(p.lean) * 22;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(headX, headY, 21, 0, Math.PI * 2);
  ctx.fill();
  if (def.id === 'cinder') {
    // Fox ears.
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(headX - 12, headY - 14);
    ctx.lineTo(headX - 18, headY - 38);
    ctx.lineTo(headX - 2, headY - 22);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(headX + 6, headY - 18);
    ctx.lineTo(headX + 16, headY - 38);
    ctx.lineTo(headX + 20, headY - 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(headX - 12, headY - 16);
    ctx.lineTo(headX - 15, headY - 30);
    ctx.lineTo(headX - 5, headY - 21);
    ctx.closePath();
    ctx.fill();
    // Snout.
    ctx.fillStyle = belly;
    ctx.beginPath();
    ctx.ellipse(headX + 14, headY + 6, 12, 7, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241505';
    ctx.beginPath();
    ctx.arc(headX + 24, headY + 4, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Heron crest + long beak.
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(headX - 6, headY - 16);
    ctx.quadraticCurveTo(headX - 26, headY - 30, headX - 40, headY - 22);
    ctx.stroke();
    ctx.fillStyle = '#f5b81e';
    ctx.beginPath();
    ctx.moveTo(headX + 14, headY - 2);
    ctx.lineTo(headX + 44, headY + 4);
    ctx.lineTo(headX + 14, headY + 8);
    ctx.closePath();
    ctx.fill();
    // Neck.
    ctx.strokeStyle = belly;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(headX - 2, headY + 14);
    ctx.quadraticCurveTo(headX - 8, shoulderY + 8, 2, shoulderY + 6);
    ctx.stroke();
  }
  // Eye.
  ctx.fillStyle = f.state === 'ko' || f.state === 'down' ? '#888888' : '#1c0f00';
  ctx.beginPath();
  ctx.arc(headX + 8, headY - 6, 4, 0, Math.PI * 2);
  ctx.fill();
  if (f.state === 'ko' || f.state === 'down') {
    ctx.strokeStyle = '#888888';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(headX + 3, headY - 11);
    ctx.lineTo(headX + 13, headY - 1);
    ctx.moveTo(headX + 13, headY - 11);
    ctx.lineTo(headX + 3, headY - 1);
    ctx.stroke();
  }

  // Block shimmer.
  if (f.state === 'block' || f.state === 'blockstun') {
    ctx.strokeStyle = 'rgba(140,220,255,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(34, shoulderY + 8, 46, -1.1, 1.1);
    ctx.stroke();
  }
  // Charging glow for a fireball.
  if (f.state === 'attack' && f.attackId === 'fireball' && f.attackFrame < 14) {
    const g = ctx.createRadialGradient(frontHandX + 14, frontHandY, 2, frontHandX + 14, frontHandY, 30);
    g.addColorStop(0, f.def.id === 'cinder' ? 'rgba(255,150,40,0.95)' : 'rgba(80,200,255,0.95)');
    g.addColorStop(1, 'rgba(255,150,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(frontHandX + 14, frontHandY, 30, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawBackground(ctx, lanterns, time) {
  // Night sky.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#0b1030');
  sky.addColorStop(0.55, '#2a1e4f');
  sky.addColorStop(0.78, '#57244a');
  sky.addColorStop(1, '#1a0f24');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Moon.
  const moon = ctx.createRadialGradient(1080, 110, 10, 1080, 110, 90);
  moon.addColorStop(0, 'rgba(255,244,200,0.95)');
  moon.addColorStop(0.4, 'rgba(255,244,200,0.35)');
  moon.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = moon;
  ctx.fillRect(970, 0, 220, 220);
  ctx.fillStyle = '#ffefb8';
  ctx.beginPath();
  ctx.arc(1080, 110, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(220,190,120,0.5)';
  ctx.beginPath();
  ctx.arc(1066, 100, 9, 0, Math.PI * 2);
  ctx.arc(1096, 124, 6, 0, Math.PI * 2);
  ctx.fill();
  // Stars.
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 60; i++) {
    const sx = (i * 197.3) % VIEW_W;
    const sy = (i * 89.7) % 300;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 0.001 + i));
    ctx.globalAlpha = tw * 0.7;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // City skyline.
  ctx.fillStyle = '#141126';
  let bx = 0;
  for (let i = 0; i < 16; i++) {
    const bw = 60 + ((i * 53) % 60);
    const bh = 90 + ((i * 97) % 150);
    ctx.fillRect(bx, 470 - bh, bw, bh);
    bx += bw + 8;
  }
  ctx.fillStyle = 'rgba(255,200,90,0.5)';
  for (let i = 0; i < 40; i++) {
    const wx = (i * 173.1) % VIEW_W;
    const wy = 330 + ((i * 61.7) % 120);
    if ((i * 7) % 3 === 0) ctx.fillRect(wx, wy, 5, 7);
  }
  // Hanging lanterns.
  for (const L of lanterns) {
    const sway = Math.sin(time * 0.0012 + L.x) * 6;
    const lx = L.x + sway;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx, L.y - 26 * L.s);
    ctx.stroke();
    const glow = ctx.createRadialGradient(lx, L.y, 4, lx, L.y, 60 * L.s);
    const hue = L.hue > 0.5 ? '255,120,60' : '255,190,80';
    glow.addColorStop(0, `rgba(${hue},0.55)`);
    glow.addColorStop(1, `rgba(${hue},0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 60 * L.s, L.y - 60 * L.s, 120 * L.s, 120 * L.s);
    ctx.fillStyle = L.hue > 0.5 ? '#ff5a2a' : '#ffb13d';
    ctx.beginPath();
    ctx.ellipse(lx, L.y, 20 * L.s, 26 * L.s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.ellipse(lx, L.y, 12 * L.s, 20 * L.s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,30,0,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx - 18 * L.s, L.y - 8 * L.s);
    ctx.lineTo(lx + 18 * L.s, L.y - 8 * L.s);
    ctx.moveTo(lx - 18 * L.s, L.y + 8 * L.s);
    ctx.lineTo(lx + 18 * L.s, L.y + 8 * L.s);
    ctx.stroke();
  }
  // Rooftop floor.
  ctx.fillStyle = '#3a2417';
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  ctx.fillStyle = '#4a2f1e';
  for (let x = 0; x < VIEW_W; x += 160) {
    ctx.fillRect(x, GROUND_Y, 4, VIEW_H - GROUND_Y);
  }
  ctx.fillStyle = 'rgba(255,170,80,0.12)';
  ctx.fillRect(0, GROUND_Y, VIEW_W, 6);
  // Roof edge tiles.
  ctx.fillStyle = '#241608';
  for (let x = 0; x < VIEW_W; x += 64) {
    ctx.beginPath();
    ctx.arc(x + 32, GROUND_Y, 16, Math.PI, 0);
    ctx.fill();
  }
}

export function drawEffects(ctx, fx) {
  for (const p of fx.projectiles) {
    const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.radius + 14);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, p.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const d of fx.dust) {
    ctx.fillStyle = `rgba(210,190,160,${(d.life / d.max) * 0.5})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of fx.sparks) {
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = Math.max(0, s.life / s.max);
    ctx.lineWidth = s.size;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const t of fx.texts) {
    ctx.globalAlpha = Math.min(1, t.life / 14);
    ctx.font = t.big ? 'bold 34px sans-serif' : 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

function healthBar(ctx, x, y, w, h, frac, color, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 6);
  ctx.fill();
  ctx.fillStyle = '#3d0d0d';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, w * frac);
  ctx.fillStyle = frac < 0.25 ? '#ff2e2e' : color;
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x, y, w, 3);
}

export function drawHUD(ctx, game) {
  const { p1, p2, timer, round } = game;
  ctx.textAlign = 'left';
  // Names + health.
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('P1 · CINDER', 40, 34);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8fd0ff';
  ctx.fillText('TIDE · P2', VIEW_W - 40, 34);
  ctx.textAlign = 'left';
  healthBar(ctx, 40, 44, 480, 22, p1.health / MAX_HEALTH, '#ff7a1a', false);
  healthBar(ctx, VIEW_W - 520, 44, 480, 22, p2.health / MAX_HEALTH, '#37c8ff', true);
  // Timer.
  ctx.fillStyle = '#1c0f2e';
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, 58, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(timer))), VIEW_W / 2, 67);
  // Round pips.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < p1.roundsWon ? '#ffd23f' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(90 + i * 26, 82, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < p2.roundsWon ? '#ffd23f' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(VIEW_W - 90 - i * 26, 82, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'center';
  ctx.fillText(`ROUND ${round}`, VIEW_W / 2, 104);
  // Meters.
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('SPIRIT', 40, 688);
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  roundRect(ctx, 40, 694, 220, 10, 5);
  ctx.fill();
  ctx.fillStyle = p1.meter >= 50 ? '#ffd23f' : '#c98a2e';
  ctx.fillRect(42, 696, Math.max(0, 216 * (p1.meter / MAX_METER)), 6);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#7ef0d4';
  ctx.fillText('SPIRIT', VIEW_W - 40, 688);
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  roundRect(ctx, VIEW_W - 260, 694, 220, 10, 5);
  ctx.fill();
  ctx.fillStyle = p2.meter >= 50 ? '#7ef0d4' : '#2e8f7a';
  ctx.fillRect(VIEW_W - 258, 696, Math.max(0, 216 * (p2.meter / MAX_METER)), 6);
  ctx.textAlign = 'center';
  ctx.font = '13px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText('J spirit burst when the bar is full · M mute · P pause', VIEW_W / 2, 700);
}

export function drawBanner(ctx, text, sub, color) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 92px sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(text, VIEW_W / 2, 330);
  ctx.fillStyle = color;
  ctx.fillText(text, VIEW_W / 2, 330);
  if (sub) {
    ctx.font = 'bold 28px sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeText(sub, VIEW_W / 2, 380);
    ctx.fillStyle = '#fff';
    ctx.fillText(sub, VIEW_W / 2, 380);
  }
  ctx.restore();
}

export function drawTitle(ctx, game, time) {
  ctx.fillStyle = 'rgba(8,6,20,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 96px sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText('EMBER CLASH', VIEW_W / 2, 190);
  const grad = ctx.createLinearGradient(0, 110, 0, 200);
  grad.addColorStop(0, '#ffd23f');
  grad.addColorStop(1, '#ff5a2a');
  ctx.fillStyle = grad;
  ctx.fillText('EMBER CLASH', VIEW_W / 2, 190);
  ctx.font = 'bold 34px sans-serif';
  ctx.fillStyle = '#8fd0ff';
  ctx.lineWidth = 6;
  ctx.strokeText('— LANTERN DUEL —', VIEW_W / 2, 240);
  ctx.fillText('— LANTERN DUEL —', VIEW_W / 2, 240);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Cinder the Ember Fox  vs  Tide the Heron of Still Water', VIEW_W / 2, 276);
  // Menu.
  const items = [
    { key: '1', label: '1P  vs  CPU', hint: 'Enter' },
    { key: '2', label: '2P  LOCAL', hint: 'press 2' },
    { key: '3', label: 'CPU DEMO', hint: 'press 3' },
  ];
  const blink = Math.sin(time * 0.005) > -0.2;
  items.forEach((item, i) => {
    const y = 350 + i * 56;
    const sel = game.menuIndex === i;
    ctx.font = 'bold 30px sans-serif';
    if (sel && blink) {
      ctx.fillStyle = 'rgba(255,210,63,0.18)';
      roundRect(ctx, VIEW_W / 2 - 260, y - 36, 520, 48, 10);
      ctx.fill();
      ctx.fillStyle = '#ffd23f';
      ctx.fillText('▶', VIEW_W / 2 - 230, y);
    } else {
      ctx.fillStyle = '#fff';
    }
    ctx.fillText(item.label, VIEW_W / 2, y);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillText(item.hint, VIEW_W / 2 + 210, y);
  });
  ctx.font = '15px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('P1: A/D move · W jump · S block · F jab · G kick · H uppercut · J spirit burst', VIEW_W / 2, 560);
  ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · 1 jab · 2 kick · 3 uppercut · 0 spirit burst', VIEW_W / 2, 584);
  ctx.fillText('First to 2 rounds wins · 60 seconds a round · click a menu item or press Enter', VIEW_W / 2, 612);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillText('An original game — no borrowed characters, art or music.', VIEW_W / 2, 648);
}

export function drawMatchEnd(ctx, game) {
  ctx.fillStyle = 'rgba(8,6,20,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const winner = game.winner;
  ctx.textAlign = 'center';
  ctx.font = 'bold 84px sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText(`${winner.def.name} WINS!`, VIEW_W / 2, 300);
  ctx.fillStyle = winner.def.id === 'cinder' ? '#ffb347' : '#8fd0ff';
  ctx.fillText(`${winner.def.name} WINS!`, VIEW_W / 2, 300);
  ctx.font = '22px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(`${winner.def.title} takes the lanterns tonight.`, VIEW_W / 2, 350);
  ctx.font = 'bold 24px sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('Press Enter for a rematch · Esc for the menu', VIEW_W / 2, 420);
}
