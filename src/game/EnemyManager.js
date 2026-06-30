// ============================================================
// EnemyManager — spawns, updates, and manages all enemies.
// Handles special abilities: healer, wizard, ork_boss spawning,
// armored_goblin death spawn.
// ============================================================

import { Enemy } from './Enemy.js';
import enemyDefs from '../data/enemies.json';

export class EnemyManager {
  constructor() {
    /** @type {Enemy[]} */
    this.enemies = [];
    this._toSpawn  = [];   // [{def, delay}] queue
    this._spawnTimer = 0;
    this._done = false;    // all enemies spawned
    this._onEnemyReachEnd = null;
    this._onEnemyDie      = null;
    this._onSpawnEnemy    = null;
  }

  onEnemyReachEnd(cb) { this._onEnemyReachEnd = cb; }
  onEnemyDie(cb)      { this._onEnemyDie      = cb; }
  onSpawnEnemy(cb)    { this._onSpawnEnemy    = cb; }

  /**
   * Begin a wave.
   * @param {object[]} waveEntries  [{type, count}]
   * @param {number} spawnInterval  seconds between each enemy
   * @param {{x,y}[]} path  grid path
   */
  startWave(waveEntries, spawnInterval, path) {
    this.enemies = [];
    this._path   = path;
    this._done   = false;

    // Build flat spawn queue
    this._spawnQueue = [];
    let time = 0;
    for (const entry of waveEntries) {
      const def = enemyDefs[entry.type];
      if (!def) { console.warn('Unknown enemy type:', entry.type); continue; }
      for (let i = 0; i < entry.count; i++) {
        this._spawnQueue.push({ def, time });
        time += spawnInterval;
      }
    }
    this._waveTime = 0;
    this._nextSpawnIdx = 0;
  }

  stopWave() {
    this.enemies = [];
    this._spawnQueue = [];
    this._nextSpawnIdx = 0;
    this._done = true;
  }

  /** True when all enemies have been spawned AND are dead or gone */
  get waveFinished() {
    if (!this._done && this._nextSpawnIdx < (this._spawnQueue?.length ?? 0)) return false;
    return this.enemies.every(e => e.dead || e.reachedEnd);
  }

  update(dt) {
    this._waveTime = (this._waveTime ?? 0) + dt;

    // Spawn queued enemies
    while (
      this._spawnQueue &&
      this._nextSpawnIdx < this._spawnQueue.length &&
      this._spawnQueue[this._nextSpawnIdx].time <= this._waveTime
    ) {
      const { def } = this._spawnQueue[this._nextSpawnIdx++];
      const enemy = new Enemy(def, this._path);
      this.enemies.push(enemy);
      if (this._onSpawnEnemy) this._onSpawnEnemy(enemy);
    }

    if (this._nextSpawnIdx >= (this._spawnQueue?.length ?? 0)) {
      this._done = true;
    }

    // --- Special ability: wizard speeds up nearest enemy ---
    const wizards = this.enemies.filter(e => !e.dead && !e.reachedEnd && e.special === 'speed_boost');
    // Reset all wizard boosts first
    for (const e of this.enemies) {
      if (!e.dead && !e.reachedEnd) e.resetSpeedBoost();
    }
    for (const wiz of wizards) {
      // Find nearest non-wizard, living enemy
      let nearest = null, nearestDist = Infinity;
      for (const e of this.enemies) {
        if (e === wiz || e.dead || e.reachedEnd) continue;
        const d = Math.hypot(e.gridX - wiz.gridX, e.gridY - wiz.gridY);
        if (d < nearestDist) { nearestDist = d; nearest = e; }
      }
      if (nearest) nearest.setSpeedMult(2);
    }

    // --- Special ability: healer heals nearby ---
    const healers = this.enemies.filter(e => !e.dead && !e.reachedEnd && e.special === 'heal_aura');
    for (const healer of healers) {
      const radius = healer.def.healRadius ?? 0.5;
      const hps    = (healer.def.healPerSecond ?? 2.0) * dt;
      for (const e of this.enemies) {
        if (e.dead || e.reachedEnd) continue;
        const d = Math.hypot(e.gridX - healer.gridX, e.gridY - healer.gridY);
        if (d <= radius) e.heal(hps);
      }
    }

    // --- Advance enemies along path ---
    const toSpawn = [];
    for (const enemy of this.enemies) {
      if (enemy.dead || enemy.reachedEnd) continue;

      // Ork boss spawning
      if (enemy.special === 'spawn_ork') {
        enemy._spawnTimer = (enemy._spawnTimer ?? 0) + dt;
        if (enemy._spawnTimer >= (enemy.def.spawnInterval ?? 3)) {
          enemy._spawnTimer = 0;
          const spawnDef = enemyDefs[enemy.def.spawnType ?? 'ork'];
          if (spawnDef) {
            const spawned = new Enemy(spawnDef, this._path);
            // Spawn at ork boss's current position, targeting the same waypoint
            spawned.pathIdx = enemy.pathIdx;
            spawned.gridX   = enemy.gridX;
            spawned.gridY   = enemy.gridY;
            toSpawn.push(spawned);
            if (this._onSpawnEnemy) this._onSpawnEnemy(spawned);
          }
        }
      }

      const reachedEnd = enemy.advance(dt);
      if (reachedEnd) {
        if (this._onEnemyReachEnd) this._onEnemyReachEnd(enemy);
      }
    }

    // Add spawned enemies
    this.enemies.push(...toSpawn);

    // Process deaths
    const justDied = this.enemies.filter(e => e.dead && !e._deathProcessed);
    for (const e of justDied) {
      e._deathProcessed = true;
      if (this._onEnemyDie) this._onEnemyDie(e);

      // Armored goblin spawns goblin on death
      if (e.special === 'spawn_on_death') {
        const spawnDef = enemyDefs[e.def.spawnOnDeath];
        if (spawnDef) {
          const spawned = new Enemy(spawnDef, this._path);
          spawned.pathIdx = e.pathIdx;
          spawned.gridX   = e.gridX;
          spawned.gridY   = e.gridY;
          this.enemies.push(spawned);
          if (this._onSpawnEnemy) this._onSpawnEnemy(spawned);
        }
      }
    }
  }

  /** Return living enemies sorted by progress (furthest first) */
  get livingByProgress() {
    return this.enemies
      .filter(e => !e.dead && !e.reachedEnd)
      .sort((a, b) => b.progress - a.progress);
  }
}
