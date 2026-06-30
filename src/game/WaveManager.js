// ============================================================
// WaveManager — tracks wave progression, triggers new waves,
// hands off to EnemyManager.
// ============================================================

import wavesData from '../data/waves.json';
import { TOTAL_WAVES, LASER_UNLOCK_WAVES } from '../Constants.js';

export class WaveManager {
  constructor() {
    this.currentWave = 0;   // 0 = not started yet; increments to 1 on first start
    this.totalWaves  = TOTAL_WAVES;
    this._waveActive = false;
  }

  get waveActive() { return this._waveActive; }

  /** Data for the upcoming wave (currentWave + 1 when between waves, or currentWave during wave) */
  get nextWaveData() {
    const idx = this._waveActive ? this.currentWave : this.currentWave + 1;
    return wavesData.find(w => w.wave === idx) ?? null;
  }

  get currentWaveData() {
    return wavesData.find(w => w.wave === this.currentWave) ?? null;
  }

  /** Summary of incoming enemies for the wave tooltip */
  get incomingEnemySummary() {
    const data = this.nextWaveData;
    if (!data) return [];
    // Aggregate counts per type
    const counts = {};
    for (const e of data.enemies) {
      counts[e.type] = (counts[e.type] ?? 0) + e.count;
    }
    return Object.entries(counts).map(([type, count]) => ({ type, count }));
  }

  /** Returns {enemies, spawnInterval} for the wave being started */
  startWave() {
    this.currentWave++;
    this._waveActive = true;
    const data = this.currentWaveData;
    return { enemies: data?.enemies ?? [], spawnInterval: data?.spawnInterval ?? 1.5 };
  }

  waveFinished() {
    this._waveActive = false;
  }

  /** Whether a new laser should be awarded after completing the given wave number */
  isLaserUnlockWave(waveNum) {
    return LASER_UNLOCK_WAVES.includes(waveNum);
  }

  get isGameOver() {
    return this.currentWave >= this.totalWaves && !this._waveActive;
  }

  get allWavesComplete() {
    return this.currentWave >= this.totalWaves;
  }
}
