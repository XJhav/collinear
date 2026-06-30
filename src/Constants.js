// ============================================================
// GAME CONSTANTS — all tunable values live here
// ============================================================

export const TOTAL_WAVES        = 25;
export const TILES_TO_CHOOSE_FROM = 3;

export const X_MIN = -3;
export const X_MAX =  3;
export const Y_MIN = -3;
export const Y_MAX =  3;

export const CASTLE_MAX_HP   = 10;
export const LASER_HIT_RADIUS = 0.25; // grid units

export const TILE_RARITY_WEIGHTS = {
  common:    50,
  uncommon:  30,
  rare:      15,
  legendary:  5,
};

// Laser unlocked after these wave numbers (after tile selection for that wave)
export const LASER_UNLOCK_WAVES = [5, 15];

// Starting equation capacity
export const EQUATION_START_CAPACITY = 5;

// Fire rate clamp: minimum fires per second (once per 5 minutes)
export const MIN_FIRE_RATE = 1 / 300;

// Number of x-samples used when drawing / hit-testing a laser curve
export const LASER_SAMPLE_COUNT = 200;

// Field pixel art canvas resolution (scaled up with nearest-neighbor)
export const FIELD_CANVAS_W = 320;
export const FIELD_CANVAS_H = 320;

// Laser colors (cycled per laser, no repeats while ≤ 7 lasers)
export const LASER_COLORS = [
  0xff3333, // red
  0xff8800, // orange
  0xffee00, // yellow
  0x33cc33, // green
  0x3399ff, // blue
  0xaa44ff, // purple
  0xff66cc, // pink
];

// Path corridor half-width in grid units (visual only)
export const PATH_HALF_WIDTH = 0.18;

// Castle sprite size in field pixels
export const CASTLE_SPRITE_PX = 32;

// Enemy sprite size in field pixels
export const ENEMY_SPRITE_PX = 16;
