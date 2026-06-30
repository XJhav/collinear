// ============================================================
// LaserManager — manages all lasers, fires them each frame,
// applies damage to enemies.
// ============================================================

import { Laser } from './Laser.js';
import { LASER_COLORS } from '../Constants.js';

export class LaserManager {
  constructor() {
    /** @type {Laser[]} */
    this.lasers = [];
    this._usedColors = [];
  }

  /** Add the initial laser (index 1) */
  addLaser() {
    const index     = this.lasers.length + 1;
    const posKind   = index % 2 === 1 ? 'y=' : 'x=';
    const colorIdx  = this._nextColorIndex();
    const laser     = new Laser(index, posKind, colorIdx);
    this.lasers.push(laser);
    return laser;
  }

  _nextColorIndex() {
    for (let i = 0; i < LASER_COLORS.length; i++) {
      if (!this._usedColors.includes(i)) {
        this._usedColors.push(i);
        return i;
      }
    }
    // More than 7 lasers — wrap (spec says this won't happen normally)
    const idx = this.lasers.length % LASER_COLORS.length;
    return idx;
  }

  allCompile() {
    return this.lasers.every(l => l.allCompile());
  }

  startWave() {
    for (const laser of this.lasers) laser.startWave();
  }

  stopWave() {
    for (const laser of this.lasers) laser.stopWave();
  }

  /**
   * Update all lasers each frame.
   * @param {number} dt
   * @param {Enemy[]} enemies
   * @returns {Array} all hit results [{enemy, damage, hitPos}]
   */
  update(dt, enemies) {
    const allHits = [];
    for (const laser of this.lasers) {
      const hits = laser.update(dt, enemies);
      allHits.push(...hits);
    }
    // Apply damage
    for (const { enemy, damage } of allHits) {
      if (!enemy.dead) enemy.takeDamage(damage);
    }
    return allHits;
  }

  updatePreview(t = 0) {
    for (const laser of this.lasers) laser.updatePreview(t);
  }
}
