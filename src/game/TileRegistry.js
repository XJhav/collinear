// ============================================================
// TileRegistry — loads tile definitions from JSON and provides
// lookup + random-selection with rarity weights.
// ============================================================

import tilesData from '../data/tiles.json';
import { TILE_RARITY_WEIGHTS } from '../Constants.js';

class TileRegistry {
  constructor() {
    /** @type {Map<string, object>} */
    this._byId = new Map();
    for (const t of tilesData) {
      this._byId.set(t.id, t);
    }
  }

  /** Return tile definition by id, or null */
  getById(id) {
    return this._byId.get(id) ?? null;
  }

  /** Return all tile definitions */
  getAll() {
    return [...this._byId.values()];
  }

  /** Return all non-consumable tile definitions (for random reward pool) */
  getRewardPool() {
    return this.getAll().filter(t => t.type !== 'consumable' || true); // include consumables
  }

  /**
   * Pick N distinct random tiles using rarity weighting.
   * @param {number} count
   * @param {string[]} [exclude]  tile ids to exclude from pool
   * @returns {object[]} array of tile definitions
   */
  pickRandom(count, exclude = []) {
    const pool = this.getRewardPool().filter(t => !exclude.includes(t.id));
    const result = [];
    const used = new Set();

    for (let i = 0; i < count; i++) {
      const available = pool.filter(t => !used.has(t.id));
      if (available.length === 0) break;

      // Build weighted pool
      const weighted = [];
      for (const tile of available) {
        const w = TILE_RARITY_WEIGHTS[tile.rarity] ?? 1;
        for (let j = 0; j < w; j++) weighted.push(tile);
      }
      const picked = weighted[Math.floor(Math.random() * weighted.length)];
      result.push(picked);
      used.add(picked.id);
    }

    return result;
  }

  /** Pick one random tile (for slot machine display) */
  pickOneRandom() {
    const all = this.getAll();
    return all[Math.floor(Math.random() * all.length)];
  }
}

export const tileRegistry = new TileRegistry();
