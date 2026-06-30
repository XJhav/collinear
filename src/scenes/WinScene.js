// ============================================================
// WinScene — shown when all TOTAL_WAVES are cleared
// ============================================================

import Phaser from 'phaser';

export class WinScene extends Phaser.Scene {
  constructor() { super({ key: 'WinScene' }); }

  init(data) { this._state = data?.state; }

  create() {
    const W = this.scale.width, H = this.scale.height, cx = W/2;

    this.add.rectangle(0, 0, W, H, 0x0d1117).setOrigin(0,0);
    const g = this.add.graphics();
    g.lineStyle(1, 0x1e2532, 1);
    const gs = 48;
    for (let x = 0; x < W; x += gs) g.lineBetween(x, 0, x, H);
    for (let y = 0; y < H; y += gs) g.lineBetween(0, y, W, y);

    // Confetti circles
    const confettiColors = [0x3b82f6, 0xa855f7, 0xec4899, 0x22c55e, 0xf59e0b];
    for (let i = 0; i < 50; i++) {
      const cc = this.add.circle(
        Math.random() * W, Math.random() * H * 0.3,
        4 + Math.random() * 6, confettiColors[i % confettiColors.length], 0.85
      );
      this.tweens.add({
        targets: cc, y: cc.y + H * 0.7,
        duration: 2000 + Math.random() * 2000,
        ease: 'Linear', loop: -1, delay: Math.random() * 2000,
      });
    }

    this.add.text(cx, 90, 'Collinear!', {
      fontFamily: '"Fredoka One", system-ui, sans-serif',
      fontSize: '64px', color: '#f0f6ff',
    }).setOrigin(0.5, 0.5);

    this.add.text(cx, 152, 'All waves cleared', {
      fontFamily: '"Nunito", system-ui, sans-serif', fontSize: '18px', color: '#6b7fa3',
    }).setOrigin(0.5, 0.5);

    const s = this._state;
    const stats = s ? [
      ['Waves Cleared',   s.wavesCleared],
      ['Enemies Killed',  s.enemiesKilled],
      ['Tiles Collected', s.tilesCollected],
    ] : [];

    const statY = 220;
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
