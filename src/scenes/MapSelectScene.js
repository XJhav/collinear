// ============================================================
// MapSelectScene — choose Easy, Normal, or Hard
// ============================================================

import Phaser from 'phaser';
import mapsData from '../data/maps.json';

const MAPS = [
  { key: 'easy',   label: 'Easy',   desc: mapsData.easy.description,   color: 0x33aa55 },
  { key: 'normal', label: 'Normal', desc: mapsData.normal.description, color: 0xddaa22 },
  { key: 'hard',   label: 'Hard',   desc: mapsData.hard.description,   color: 0xcc3333 },
];

export class MapSelectScene extends Phaser.Scene {
  constructor() { super({ key: 'MapSelectScene' }); }

  create() {
    const W  = this.scale.width;
    const H  = this.scale.height;
    const cx = W / 2;

    // Dark background
    this.add.rectangle(0, 0, W, H, 0x0d1117).setOrigin(0, 0);

    // Subtle grid
    const g = this.add.graphics();
    g.lineStyle(1, 0x1e2532, 1);
    const gs = 48;
    for (let x = 0; x < W; x += gs) g.lineBetween(x, 0, x, H);
    for (let y = 0; y < H; y += gs) g.lineBetween(0, y, W, y);

    this.add.text(cx, 70, 'Select Difficulty', {
      fontFamily: '"Fredoka One", system-ui, sans-serif',
      fontSize: '42px',
      color: '#f0f6ff',
    }).setOrigin(0.5, 0.5);

    this.add.text(cx, 115, 'Choose your path', {
      fontFamily: '"Nunito", system-ui, sans-serif',
      fontSize: '16px',
      color: '#6b7fa3',
    }).setOrigin(0.5, 0.5);

    // Map option cards
    const cardW = 220, cardH = 160, gap = 40;
    const totalW = MAPS.length * cardW + (MAPS.length - 1) * gap;
    let sx = cx - totalW / 2;

    for (const map of MAPS) {
      const cardX = sx + cardW / 2;
      const cardY = H / 2;
      this._buildCard(cardX, cardY, cardW, cardH, map);
      sx += cardW + gap;
    }

    // Back button
    const backBg = this.add.graphics();
    backBg.fillStyle(0x666666, 1);
    backBg.fillRoundedRect(cx - 80, H - 70, 160, 40, 8);
    const backTxt = this.add.text(cx, H - 50, '← Back', {
      fontFamily: '"Nunito", system-ui, sans-serif', fontSize: '18px', color: '#ffffff', fontStyle: 'bold',
    }).setOrigin(0.5, 0.5);
    const backZone = this.add.zone(cx, H - 50, 160, 40).setInteractive().setOrigin(0.5, 0.5);
    backZone.on('pointerover', () => { backBg.clear(); backBg.fillStyle(0x444444, 1); backBg.fillRoundedRect(cx - 80, H - 70, 160, 40, 8); this.game.canvas.style.cursor = 'pointer'; });
    backZone.on('pointerout',  () => { backBg.clear(); backBg.fillStyle(0x666666, 1); backBg.fillRoundedRect(cx - 80, H - 70, 160, 40, 8); this.game.canvas.style.cursor = 'default'; });
    backZone.on('pointerdown', () => {
      this.sound.play('click');
      this.scene.start('MainMenuScene');
    });
  }

  _buildCard(cx, cy, w, h, map) {
    const bg = this.add.graphics();
    const draw = (hovered) => {
      bg.clear();
      bg.fillStyle(map.color, hovered ? 0.75 : 1);
      bg.fillRoundedRect(cx - w/2, cy - h/2, w, h, 14);
      if (hovered) {
        bg.fillStyle(0xffffff, 0.15);
        bg.fillRoundedRect(cx - w/2, cy - h/2, w, h, 14);
      }
      bg.lineStyle(3, 0x111111, 1);
      bg.strokeRoundedRect(cx - w/2, cy - h/2, w, h, 14);
    };
    draw(false);

    this.add.text(cx, cy - 30, map.label, {
      fontFamily: '"Fredoka One", system-ui, sans-serif', fontSize: '28px',
      color: '#ffffff',
    }).setOrigin(0.5, 0.5);

    this.add.text(cx, cy + 10, map.desc, {
      fontFamily: '"Nunito", system-ui, sans-serif', fontSize: '13px',
      color: 'rgba(255,255,255,0.85)', wordWrap: { width: w - 20 },
    }).setOrigin(0.5, 0.5);

    const zone = this.add.zone(cx, cy, w, h).setInteractive().setOrigin(0.5, 0.5);
    zone.on('pointerover', () => { draw(true); this.game.canvas.style.cursor = 'pointer'; });
    zone.on('pointerout',  () => { draw(false); this.game.canvas.style.cursor = 'default'; });
    zone.on('pointerdown', () => {
      this.sound.play('click');
      this.scene.start('GameScene', { mapKey: map.key });
    });
  }
}
