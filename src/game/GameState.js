// ============================================================
// GameState — central store for a single run.
// Holds castle HP, inventory, stats counters.
// ============================================================

import { CASTLE_MAX_HP } from '../Constants.js';

export class GameState {
  constructor() {
    this.castleHp    = CASTLE_MAX_HP;
    this.castleMaxHp = CASTLE_MAX_HP;
    this.mapKey      = 'easy';

    /** @type {string[]} tile ids in inventory (duplicates allowed) */
    this.inventory   = [];

    // Stats
    this.wavesCleared   = 0;
    this.enemiesKilled  = 0;
    this.tilesCollected = 0;
    this.damageDealt    = 0;

    // Volume
    this.volume = 0.7;
    this.muted  = false;
  }

  damageCastle(amount) {
    this.castleHp = Math.max(0, this.castleHp - amount);
    return this.castleHp <= 0;
  }

  healCastle(amount) {
    this.castleHp = Math.min(this.castleMaxHp, this.castleHp + amount);
  }

  increaseMaxHp(amount) {
    this.castleMaxHp += amount;
  }

  get castleAlive() { return this.castleHp > 0; }

  addToInventory(tileId) {
    this.inventory.push(tileId);
    this.tilesCollected++;
  }

  removeFromInventory(tileId) {
    const idx = this.inventory.indexOf(tileId);
    if (idx !== -1) this.inventory.splice(idx, 1);
  }
}
