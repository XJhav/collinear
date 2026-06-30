// ============================================================
// Laser — owns the three equations for one laser and manages
// firing state, curve sampling, and hit detection.
// ============================================================

import { Equation } from './Equation.js';
import { makeNumber } from './ExpressionNode.js';
import {
  X_MIN, X_MAX, Y_MIN, Y_MAX,
  LASER_HIT_RADIUS, LASER_SAMPLE_COUNT,
  LASER_COLORS, MIN_FIRE_RATE,
} from '../Constants.js';
import { tileRegistry } from './TileRegistry.js';

export class Laser {
  /**
   * @param {number} index  1-based index
   * @param {'y='|'x='} posKind
   * @param {number} colorIndex  index into LASER_COLORS
   */
  constructor(index, posKind, colorIndex) {
    this.index     = index;
    this.posKind   = posKind;   // 'y=' or 'x='
    this.color     = LASER_COLORS[colorIndex % LASER_COLORS.length];
    this.colorIndex = colorIndex;

    const tileById = (id) => tileRegistry.getById(id);

    this.posEq = new Equation(posKind, index, tileById);
    this.dmgEq = new Equation('d=',    index, tileById);
    this.rateEq= new Equation('r=',    index, tileById);

    // Initialize default tiles: y=0 (or x=0), d=1, r=2
    this.posEq.setRoot(makeNumber('num_0', 0));
    this.dmgEq.setRoot(makeNumber('num_1', 1));
    this.rateEq.setRoot(makeNumber('num_2', 2));

    // Firing state
    this._fireTimer      = 0;   // seconds until next fire
    this._flashTimer     = 0;   // laser flash animation timer (0..1)
    this._flashDuration  = 0;   // seconds for one flash cycle
    this._curvePoints    = [];  // cached sampled curve [{x,y},...] in grid units
    this._hitX           = null; // grid x/y where laser stopped (null = no hit or full extent)
    this._waveTime       = 0;   // seconds since wave start
    this._active         = false; // true during a wave
  }

  get equations() {
    return [this.posEq, this.dmgEq, this.rateEq];
  }

  allCompile() {
    // Position and rate must always compile; damage can be x/y dependent (checked at fire time)
    const posOk  = this.posEq.compiles({ x: 0, y: 0, t: 0 });
    const rateOk = this.rateEq.compiles({ t: 0 });
    const dmgOk  = this.dmgEq.compiles({ x: 0, y: 0, t: 0 });
    return posOk && rateOk && dmgOk;
  }

  /** Called at the start of a wave */
  startWave() {
    this._active   = true;
    this._waveTime = 0;
    const rate = this.rateEq.evaluateFireRate({ t: 0 });
    const interval = rate > 0 ? 1 / rate : Infinity;
    this._fireTimer = interval;
    this._flashTimer = 0;
    this._flashDuration = interval;
    this._rebuildCurve(0);
  }

  stopWave() {
    this._active = false;
    this._hitX   = null;
    this._rebuildCurve(0);
  }

  /**
   * Update laser each frame.
   * @param {number} dt  delta time in seconds
   * @param {Enemy[]} enemies  current living enemies
   * @returns {{hit: boolean, enemy: Enemy|null, damage: number, hitPos: {x,y}|null}}[]
   */
  update(dt, enemies) {
    if (!this._active) return [];

    this._waveTime += dt;
    const results = [];

    const rate = this.rateEq.evaluateFireRate({ t: this._waveTime });
    const interval = rate > 0 ? 1 / rate : Infinity;
    this._flashDuration = interval;

    if (rate > 0) {
      this._fireTimer -= dt;
      if (this._fireTimer <= 0) {
        this._fireTimer += interval;
        this._flashTimer = 1; // reset flash to full
        const hits = this._fire(enemies);
        results.push(...hits);
      } else {
        this._flashTimer = Math.max(0, this._flashTimer - dt / interval);
      }
    } else {
      this._flashTimer = 0;
    }

    return results;
  }

  /**
   * Fire the laser: always pierces through all enemies.
   * The Nth enemy hit in a single shot takes N× base damage.
   * Returns array of hit results with { enemy, damage, hitPos, hitIndex }.
   */
  _fire(enemies) {
    const t = this._waveTime;
    const results = [];

    const points = this._sampleCurve(t);
    if (points.length === 0) return results;

    this._curvePoints = points;
    this._hitX = null;

    const alive = enemies.filter(e => e.hp > 0);
    // Track which enemies have already been hit this shot (by id)
    const hitSet = new Set();
    let hitCount = 0;

    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      for (const enemy of alive) {
        if (hitSet.has(enemy.id)) continue;
        const dist = Math.hypot(enemy.gridX - p.x, enemy.gridY - p.y);
        if (dist <= LASER_HIT_RADIUS) {
          hitCount++;
          const baseDmg = this.dmgEq.evaluateDamage({ x: enemy.gridX, y: enemy.gridY, t });
          const dmg = baseDmg * hitCount; // Nth hit = N× multiplier
          results.push({ enemy, damage: dmg, hitPos: { x: p.x, y: p.y }, hitIndex: hitCount });
          hitSet.add(enemy.id);
        }
      }
    }

    return results;
  }

  /** Sample the position curve, returning [{x,y}] in grid units, ordered left→right (y=) or bottom→top (x=) */
  _sampleCurve(t = 0) {
    const points = [];
    const n = LASER_SAMPLE_COUNT;

    if (this.posKind === 'y=') {
      for (let i = 0; i <= n; i++) {
        const x = X_MIN + (X_MAX - X_MIN) * (i / n);
        const y = this.posEq.evaluatePosition(x, { t });
        if (y === null || !isFinite(y)) continue;
        points.push({ x, y });
      }
    } else {
      for (let i = 0; i <= n; i++) {
        const y = Y_MIN + (Y_MAX - Y_MIN) * (i / n);
        const x = this.posEq.evaluatePosition(y, { t });
        if (x === null || !isFinite(x)) continue;
        points.push({ x, y });
      }
    }
    return points;
  }

  _rebuildCurve(t = 0) {
    this._curvePoints = this._sampleCurve(t);
    this._hitX = null;
  }

  /** Called every frame even when not in wave, to update preview curve */
  updatePreview(t = 0) {
    this._rebuildCurve(t);
  }

  get curvePoints() { return this._curvePoints; }
  get flashAlpha()  { return this._flashTimer; }  // 0..1
  get isActive()    { return this._active; }
}
