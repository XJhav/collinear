// ============================================================
// PreloadScene — loads all assets before any scene runs
// ============================================================

import Phaser from 'phaser';

// Minimal silent WAV data URL
const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';

export class PreloadScene extends Phaser.Scene {
  constructor() { super({ key: 'PreloadScene' }); }

  preload() {
    const W = this.scale.width, H = this.scale.height;

    // Loading bar
    const bar = this.add.graphics();
    bar.fillStyle(0x3399ff, 1);
    this.load.on('progress', (t) => {
      bar.clear();
      bar.fillStyle(0x3399ff, 1);
      bar.fillRect(W/2 - 150, H/2 - 10, 300 * t, 20);
    });

    this.add.rectangle(W/2, H/2, 304, 24, 0x333333).setOrigin(0.5,0.5);
    this.add.text(W/2, H/2 - 30, 'Loading...', {
      fontFamily: 'monospace', fontSize: '16px', color: '#ffffff',
    }).setOrigin(0.5,0.5);

    // Audio: try to load from public/assets/audio/, fall back to silent
    const audioFiles = {
      click:     'assets/audio/click.wav',
      pop:       'assets/audio/pop.wav',
      error:     'assets/audio/error.wav',
      pew:       'assets/audio/pew.wav',
      enemy_die: 'assets/audio/enemy_die.wav',
    };

    for (const [key, path] of Object.entries(audioFiles)) {
      // Load the file; if it 404s, we'll handle in create()
      this.load.audio(key, [path, SILENT_WAV]);
    }
  }

  create() {
    // If any audio keys are missing, register silent placeholders
    const audioKeys = ['click', 'pop', 'error', 'pew', 'enemy_die'];
    for (const key of audioKeys) {
      if (!this.cache.audio.exists(key)) {
        this.cache.audio.add(key, this._createSilentAudioData());
      }
    }

    this.scene.start('MainMenuScene');
  }

  _createSilentAudioData() {
    // Create a minimal AudioBuffer as placeholder
    if (typeof AudioContext !== 'undefined' || typeof webkitAudioContext !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const buf = ctx.createBuffer(1, 1, 22050);
      ctx.close();
      return buf;
    }
    return null;
  }
}
