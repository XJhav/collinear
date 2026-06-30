// ============================================================
// Enemy — one instance of an enemy moving along the map path.
// ============================================================

let _nextId = 1;

export class Enemy {
  /**
   * @param {object} def  enemy definition from enemies.json
   * @param {{x,y}[]} path  grid-unit path points
   */
  constructor(def, path) {
    this.id      = _nextId++;
    this.def     = def;
    this.type    = def.id;
    this.name    = def.name;
    this.maxHp   = def.hp;
    this.hp      = def.hp;
    this.speed   = def.speed; // grid units/sec base speed
    this.damage  = def.damage;
    this.special = def.special;
    this.sprite  = def.sprite;

    // Path traversal
    this.path       = path;
    this.pathIdx    = 0;       // index of next waypoint
    this.gridX      = path[0].x;
    this.gridY      = path[0].y;
    this.reachedEnd = false;
    this.dead       = false;

    // For wizard: is this enemy receiving a speed boost?
    this._speedMult = 1;
    this._wizardBoosted = false;

    // For healer: healing cooldown / state is handled by EnemyManager
    // For ork_boss: spawn timer
    this._spawnTimer = 0;

    // Sprite facing
    this.facingRight = true; // last horizontal direction
  }

  get isPierce() { return this.special === 'pierce'; }
  get hpFraction() { return this.hp / this.maxHp; }

  /** Effective speed (may be boosted by wizard) */
  get effectiveSpeed() {
    return this.speed * this._speedMult;
  }

  setSpeedMult(mult) {
    this._speedMult  = mult;
    this._wizardBoosted = mult > 1;
  }

  resetSpeedBoost() {
    this._speedMult     = 1;
    this._wizardBoosted = false;
  }

  /**
   * Advance the enemy along the path.
   * @param {number} dt delta seconds
   * @returns {boolean} true if enemy reached the castle this frame
   */
  advance(dt) {
    if (this.dead || this.reachedEnd) return false;

    let remaining = this.effectiveSpeed * dt;

    while (remaining > 0) {
      if (this.pathIdx >= this.path.length) {
        this.reachedEnd = true;
        return true;
      }

      const target = this.path[this.pathIdx];
      const dx = target.x - this.gridX;
      const dy = target.y - this.gridY;
      const dist = Math.hypot(dx, dy);

      if (dist <= remaining) {
        // Snap to waypoint
        this.gridX = target.x;
        this.gridY = target.y;

        // Update facing before moving to next waypoint
        if (dx > 0.001) this.facingRight = true;
        else if (dx < -0.001) this.facingRight = false;

        remaining -= dist;
        this.pathIdx++;
      } else {
        // Move partially toward waypoint
        const t = remaining / dist;
        const nx = this.gridX + dx * t;
        const ny = this.gridY + dy * t;

        if (dx > 0.001) this.facingRight = true;
        else if (dx < -0.001) this.facingRight = false;

        this.gridX = nx;
        this.gridY = ny;
        remaining = 0;
      }
    }
    return false;
  }

  takeDamage(amount) {
    this.hp = Math.max(0, this.hp - amount);
    if (this.hp <= 0) this.dead = true;
    return this.dead;
  }

  heal(amount) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  /** How far along the path this enemy has progressed (for sorting) */
  get progress() {
    return this.pathIdx + (1 - this._remainingDistToNext() / Math.max(0.001, this._segLen()));
  }

  _remainingDistToNext() {
    if (this.pathIdx >= this.path.length) return 0;
    const t = this.path[this.pathIdx];
    return Math.hypot(t.x - this.gridX, t.y - this.gridY);
  }

  _segLen() {
    if (this.pathIdx === 0 || this.pathIdx >= this.path.length) return 1;
    const a = this.path[this.pathIdx - 1];
    const b = this.path[this.pathIdx];
    return Math.max(0.001, Math.hypot(b.x - a.x, b.y - a.y));
  }
}
