// ============================================================
// LoseScene — shown when the castle reaches 0 HP
// ============================================================

import Phaser from 'phaser';

export class LoseScene extends Phaser.Scene {
  constructor() { super({ key: 'LoseScene' }); }

  init(data) { this._state = data?.state; }

  create() {
    const W = this.scale.width, H = this.scale.height, cx = W/2;

    this.add.rectangle(0, 0, W, H, 0x0d1117).setOrigin(0,0);
    const g = this.add.graphics();
    g.lineStyle(1, 0x1e2532, 1);
    const gs = 48;
    for (let x = 0; x < W; x += gs) g.lineBetween(x, 0, x, H);
    for (let y = 0; y < H; y += gs) g.lineBetween(0, y, W, y);

    // Big X
    g.lineStyle(6, 0xef4444, 0.8);
    g.lineBetween(cx - 50, H * 0.2 - 35, cx + 50, H * 0.2 + 35);
    g.lineBetween(cx + 50, H * 0.2 - 35, cx - 50, H * 0.2 + 35);

    this.add.text(cx, H * 0.35, 'Castle Destroyed', {
      fontFamily: '"Fredoka One", system-ui, sans-serif',
      fontSize: '52px', color: '#ef4444',
    }).setOrigin(0.5, 0.5);

    this.add.text(cx, H * 0.43, 'Better luck next time', {
      fontFamily: '"Nunito", system-ui, sans-serif', fontSize: '18px', color: '#6b7fa3',
    }).setOrigin(0.5, 0.5);

    const s = this._state;
    const stats = s ? [
      ['Waves Survived',  s.wavesCleared ?? 0],
      ['Enemies Killed',  s.enemiesKilled],
      ['Tiles Collected', s.tilesCollected],
    ] : [];

    const statY = H * 0.52;
    this.add.text(cx, statY - 24, 'Final Stats', {
      fontFamily: '"Fredoka One", system-ui, sans-serif', fontSize: '22px', color: '#94a3b8',
    }).setOrigin(0.5, 0.5);

    for (let i = 0; i < stats.length; i++) {
      const [label, val] = stats[i];
      this.add.text(cx - 16, statY + i * 34, label + ':', {
        fontFamily: '"Nunito", system-ui, sans-serif', fontSize: '16px', color: '#6b7fa3', fontStyle: 'bold',
      }).setOrigin(1, 0.5);
      this.add.text(cx + 16, statY + i * 34, String(val), {
        fontFamily: '"Nunito", system-ui, sans-serif', fontSize: '16px', color: '#f0f6ff', fontStyle: 'bold',
      }).setOrigin(0, 0.5);
    }

    this._makeBtn(cx, H - 80, 'Return to Menu', () => {
      this.scene.start('MainMenuScene');
    });
  }

  _makeBtn(x, y, label, cb) {
    const bg = this.add.graphics();
    bg.fillStyle(0x1d4ed8, 1); bg.fillRoundedRect(x-110, y-22, 220, 44, 12);
    const txt = this.add.text(x, y, label, { fontFamily:'"Fredoka One", system-ui, sans-serif', fontSize:'20px', color:'#ffffff' }).setOrigin(0.5,0.5);
    const z = this.add.zone(x, y, 220, 44).setInteractive().setOrigin(0.5,0.5);
    z.on('pointerover', () => { bg.clear(); bg.fillStyle(0x2563eb, 1); bg.fillRoundedRect(x-110, y-22, 220, 44, 12); this.game.canvas.style.cursor='pointer'; });
    z.on('pointerout',  () => { bg.clear(); bg.fillStyle(0x1d4ed8, 1); bg.fillRoundedRect(x-110, y-22, 220, 44, 12); this.game.canvas.style.cursor='default'; });
    z.on('pointerdown', cb);
  }
}
