// Ember Clash: Lantern Duel — shared constants and move data.
// A two-player fighting game on a night rooftop above a lantern festival.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 600;
export const ARENA_LEFT = 70;
export const ARENA_RIGHT = 1210;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HEALTH = 100;
export const MAX_METER = 100;
export const GRAVITY = 2400;
export const WALK_SPEED = 250;
export const JUMP_VY = -880;

// Frames are 1/60s ticks. startup = frames before the hit lands,
// active = frames the hitbox lives, recovery = frames before acting again.
export const MOVES = {
  jab: {
    name: 'Ember Jab',
    startup: 4, active: 3, recovery: 8,
    damage: 6, range: 84, reachY: 150, pushback: 60,
    hitstop: 3, blockstun: 8, meterGain: 8, whiffMeter: 2,
  },
  kick: {
    name: 'Lantern Kick',
    startup: 9, active: 4, recovery: 14,
    damage: 12, range: 122, reachY: 140, pushback: 150,
    hitstop: 5, blockstun: 12, meterGain: 12, whiffMeter: 3,
  },
  uppercut: {
    name: 'Sky Uppercut',
    startup: 11, active: 5, recovery: 18,
    damage: 15, range: 76, reachY: 260, pushback: 110, launchVy: -560,
    hitstop: 6, blockstun: 14, meterGain: 14, whiffMeter: 3,
  },
  fireball: {
    name: 'Spirit Burst',
    startup: 14, active: 0, recovery: 20,
    damage: 10, range: 0, reachY: 0, pushback: 90,
    hitstop: 4, blockstun: 12, meterGain: 0, whiffMeter: 0,
    meterCost: 50, projectileSpeed: 430,
  },
};

export const FIGHTERS = {
  cinder: {
    id: 'cinder',
    name: 'CINDER',
    title: 'the Ember Fox',
    body: '#e8641e',
    dark: '#a83c0c',
    light: '#ffb347',
    belly: '#fff3d6',
    accent: '#ffd23f',
    height: 164,
    width: 68,
    walkSpeed: 265,
    jumpVy: -900,
    jabDamage: 6,
    kickDamage: 12,
    blurb: 'A fox spirit who stole a lantern\'s flame and never gave it back.',
  },
  tide: {
    id: 'tide',
    name: 'TIDE',
    title: 'the Heron of Still Water',
    body: '#2e7fc2',
    dark: '#174a75',
    light: '#8fd0ff',
    belly: '#eaf6ff',
    accent: '#7ef0d4',
    height: 186,
    width: 62,
    walkSpeed: 240,
    jumpVy: -860,
    jabDamage: 6,
    kickDamage: 13,
    blurb: 'A heron who learned to fight by watching the river wear down stone.',
  },
};

// Shots the maker stages for screenshots (?shot=...&seed=...).
export const SHOT_NAMES = ['title', 'fight', 'special', 'ko'];
