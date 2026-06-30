// ============================================================
// MainMenuScene
// ============================================================

import Phaser from 'phaser';

export class MainMenuScene extends Phaser.Scene {
  constructor() { super({ key: 'MainMenuScene' }); }

  preload() {
    // Load placeholder audio
    // We create silent placeholder sounds if audio files don't exist
    const audioKeys = ['click', 'pop', 'error', 'pew', 'enemy_die'];
    for (const key of audioKeys) {
      if (!this.cache.audio.exists(key)) {
        // Create a silent audio placeholder using Web Audio API
        this.load.audio(key, this._silentAudioURL());
      }
    }
  }

  _silentAudioURL() {
    // Minimal silent WAV as a data URL
    return 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
  }

  create() {
    const W = this.scale.width;
    const H = this.scale.height;
    const cx = W / 2;

    // Dark geometric background
    this.add.rectangle(0, 0, W, H, 0x0d1117).setOrigin(0, 0);

    // Subtle coordinate grid
    const gridG = this.add.graphics();
    gridG.lineStyle(1, 0x1e2532, 1);
    const gridSize = 48;
    for (let x = 0; x < W; x += gridSize) gridG.lineBetween(x, 0, x, H);
    for (let y = 0; y < H; y += gridSize) gridG.lineBetween(0, y, W, y);

    // Accent axis lines through center
    gridG.lineStyle(1, 0x2a3650, 1);
    gridG.lineBetween(cx, 0, cx, H);
    gridG.lineBetween(0, H / 2, W, H / 2);

    // Decorative floating points (scattered dots)
    this._drawFloatingPoints(W, H);

    // Title: "Collinear"
    this.add.text(cx, H * 0.28, 'Collinear', {
      fontFamily: '"Fredoka One", system-ui, sans-serif',
      fontSize: '82px',
      color: '#f0f6ff',
    }).setOrigin(0.5, 0.5);

    // Subtitle
    this.add.text(cx, H * 0.38, 'a tower defense of equations and lasers', {
      fontFamily: '"Nunito", system-ui, sans-serif',
      fontSize: '16px',
      color: '#6b7fa3',
    }).setOrigin(0.5, 0.5);

    // Thin accent line under subtitle
    const hr = this.add.graphics();
    hr.lineStyle(1, 0x3b82f6, 0.6);
    hr.lineBetween(cx - 180, H * 0.43, cx + 180, H * 0.43);

    // Start button
    this._makeBtn(cx, H * 0.52, 'Play', 180, 48, () => {
      this.sound.play('click');
      this.scene.start('MapSelectScene');
    });

    // How to Play button
    this._makeBtn(cx, H * 0.62, 'How to Play', 180, 40, () => {
      this.sound.play('click');
      this._showHowToPlay();
    });

    // Settings button
    this._makeBtn(cx, H * 0.72, 'Settings', 150, 40, () => {
      this.sound.play('click');
      this._showSettings();
    });

    // Panels (hidden by default)
    this._buildSettingsPanel(W, H);
    this._buildHowToPlayPanel(W, H);
  }

  _drawFloatingPoints(W, H) {
    const g = this.add.graphics();
    const colors = [0x3b82f6, 0xa855f7, 0xec4899, 0x22c55e, 0xf59e0b, 0x6366f1];
    const pts = [
      [W*0.12, H*0.18], [W*0.88, H*0.22], [W*0.2, H*0.72], [W*0.8, H*0.68],
      [W*0.05, H*0.5],  [W*0.95, H*0.5],  [W*0.35, H*0.12], [W*0.65, H*0.85],
      [W*0.75, H*0.15], [W*0.25, H*0.82],
    ];
    pts.forEach(([x, y], i) => {
      const col = colors[i % colors.length];
      g.fillStyle(col, 0.7);
      g.fillCircle(x, y, 5 + (i % 3) * 3);
      g.lineStyle(1.5, col, 0.3);
      g.strokeCircle(x, y, 5 + (i % 3) * 3 + 6);
    });
  }

  _makeBtn(x, y, label, w, h, cb) {
    const bg = this.add.graphics();
    const draw = (hovered) => {
      bg.clear();
      bg.fillStyle(hovered ? 0x2563eb : 0x1d4ed8, 1);
      bg.fillRoundedRect(x - w/2, y - h/2, w, h, 12);
    };
    draw(false);

    const txt = this.add.text(x, y, label, {
      fontFamily: '"Fredoka One", system-ui, sans-serif',
      fontSize: '22px',
      color: '#ffffff',
    }).setOrigin(0.5, 0.5);

    const zone = this.add.zone(x, y, w, h).setInteractive().setOrigin(0.5, 0.5);
    zone.on('pointerover', () => { draw(true); this.game.canvas.style.cursor = 'pointer'; });
    zone.on('pointerout',  () => { draw(false); this.game.canvas.style.cursor = 'default'; });
    zone.on('pointerdown', cb);
    return { bg, txt, zone };
  }

  _buildSettingsPanel(W, H) {
    const cx = W / 2, cy = H / 2;
    this._setPanel = this.add.container(cx, cy).setDepth(100).setVisible(false);

    const overlay = this.add.rectangle(0, 0, W * 2, H * 2, 0x000000, 0.5);
    const bg = this.add.graphics();
    bg.fillStyle(0x111827, 1);
    bg.fillRoundedRect(-160, -120, 320, 240, 14);
    bg.lineStyle(1.5, 0x2a3650, 1);
    bg.strokeRoundedRect(-160, -120, 320, 240, 14);
    const title = this.add.text(0, -90, 'Settings', {
      fontFamily: '"Fredoka One", system-ui, sans-serif', fontSize: '26px', color: '#f0f6ff',
    }).setOrigin(0.5, 0.5);

    const volLbl = this.add.text(-140, -40, 'Volume', {
      fontFamily: '"Nunito", system-ui, sans-serif', fontSize: '15px', color: '#94a3b8', fontStyle: 'bold',
    }).setOrigin(0, 0.5);

    const sliderW = 160, sliderX = -20;
    const sliderTrack = this.add.graphics();
    sliderTrack.fillStyle(0x1e2532, 1);
    sliderTrack.fillRoundedRect(sliderX, -44, sliderW, 8, 4);

    const sliderFill = this.add.graphics();
    const sliderKnob = this.add.circle(sliderX + sliderW * 0.7, -40, 10, 0x3399ff);

    const updateSlider = (t) => {
      sliderFill.clear();
      sliderFill.fillStyle(0x3399ff, 1);
      sliderFill.fillRoundedRect(sliderX, -44, sliderW * t, 8, 4);
      sliderKnob.setX(sliderX + sliderW * t);
      this.sound.setVolume(t);
    };
    updateSlider(0.7);

    const sliderZone = this.add.zone(sliderX + sliderW/2, -40, sliderW + 20, 28)
      .setInteractive({ draggable: true }).setOrigin(0.5, 0.5);
    sliderZone.on('drag', (ptr, lx) => {
      const t = Phaser.Math.Clamp((lx - sliderX) / sliderW, 0, 1);
      updateSlider(t);
    });

    const closeBtn = this._makeSettingsBtn(0, 60, 'Close', () => {
      this._setPanel.setVisible(false);
    });

    this._setPanel.add([overlay, bg, title, volLbl, sliderTrack, sliderFill, sliderKnob, sliderZone, ...closeBtn]);
  }

  _makeSettingsBtn(x, y, label, cb) {
    const bg = this.add.graphics();
    bg.fillStyle(0x2a60b0, 1);
    bg.fillRoundedRect(x - 80, y - 18, 160, 36, 8);
    const txt = this.add.text(x, y, label, { fontFamily: '"Nunito", system-ui, sans-serif', fontSize: '16px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5, 0.5);
    const zone = this.add.zone(x, y, 160, 36).setInteractive().setOrigin(0.5, 0.5);
    zone.on('pointerdown', cb);
    return [bg, txt, zone];
  }

  _showSettings() {
    this._setPanel.setVisible(true);
  }

  _buildHowToPlayPanel(W, H) {
    const cx = W / 2, cy = H / 2;
    this._htpPanel = this.add.container(cx, cy).setDepth(200).setVisible(false);

    const pw = Math.min(560, W - 60);
    const ph = Math.min(440, H - 80);

    this._htpPages = [
      {
        title: 'The Basics',
        lines: [
          'Enemy points spawn and travel along a winding path',
          'toward your castle.',
          '',
          'Destroy them all before any reach the end.',
          'Each enemy that breaks through deals damage to',
          'your castle. If castle HP hits zero — game over.',
          '',
          'Survive all waves to win!',
        ],
      },
      {
        title: 'Lasers & Pierce',
        lines: [
          'Your lasers fire along mathematical curves, hitting',
          'every enemy that falls on the path.',
          '',
          '▶  Lasers pierce through ALL enemies in one shot.',
          '',
          'Damage multiplies with each enemy hit:',
          '   1st enemy  →  1× damage',
          '   2nd enemy  →  2× damage',
          '   3rd enemy  →  3× damage   ...',
          '',
          'Line enemies up — crowd control is everything.',
        ],
      },
      {
        title: 'Equations',
        lines: [
          'Each laser is controlled by three equations:',
          '',
          '  y=  →  the curve the laser fires along',
          '         (y as a function of x)',
          '',
          '  d=  →  damage dealt to the first enemy hit',
          '',
          '  r=  →  fire rate in shots per second',
          '',
          'Division by zero is handled gracefully — the laser',
          'skips gaps, deals no damage, or holds fire.',
        ],
      },
      {
        title: 'Building Equations',
        lines: [
          'Drag tiles from your inventory into equation slots.',
          '',
          '  • Number / variable tiles fill blank ( _ ) slots',
          '  • Unary tiles  (sin, neg, ...)  wrap a blank slot',
          '  • Binary tiles  (+ − × ÷ ^)  wrap an existing',
          '    term and add a blank on the other side',
          '',
          'After each wave you choose one of three offered',
          'tiles to add to your inventory. Pick wisely!',
          '',
          'Sacrifice a tile during selection to reroll the',
          'three choices.',
        ],
      },
      {
        title: 'Tips & Variables',
        lines: [
          'Variables you can use in equations:',
          '   x  →  position along the laser\'s sweep axis',
          '   t  →  time elapsed since the wave started',
          '',
          'Using t creates lasers that move over time —',
          'great for sweeping the whole field each wave.',
          '',
          'Equation capacity limits how many tiles fit.',
          'Capacity consumable tiles expand the limit.',
          '',
          'Hard maps have chaotic paths — creative equations',
          'can cover them far better than simple lines.',
        ],
      },
      {
        title: 'Good Luck!',
        lines: [
          'You\'re ready to defend the castle.',
          '',
          'Start on Easy to get comfortable with',
          'the equation system.',
          '',
          'Push into Normal and Hard for paths that demand',
          'cleverer mathematics.',
          '',
          'There\'s always a beautiful equation waiting',
          'to be discovered.',
          '',
          '           — Good luck, mathematician!',
        ],
      },
    ];

    this._htpPage = 0;

    const overlay = this.add.rectangle(0, 0, W * 2, H * 2, 0x000000, 0.55);

    const bg = this.add.graphics();
    bg.fillStyle(0x111827, 1);
    bg.fillRoundedRect(-pw / 2, -ph / 2, pw, ph, 16);
    bg.lineStyle(1.5, 0x2a3650, 1);
    bg.strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, 16);

    // Accent line under title
    const titleLine = this.add.graphics();
    titleLine.lineStyle(1, 0x3b82f6, 0.5);
    titleLine.lineBetween(-pw / 2 + 30, -ph / 2 + 52, pw / 2 - 30, -ph / 2 + 52);

    this._htpTitle = this.add.text(0, -ph / 2 + 30, '', {
      fontFamily: '"Fredoka One", system-ui, sans-serif',
      fontSize: '26px', color: '#f0f6ff',
    }).setOrigin(0.5, 0.5);

    this._htpContent = this.add.text(-pw / 2 + 72, -ph / 2 + 66, '', {
      fontFamily: '"Nunito", system-ui, sans-serif',
      fontSize: '15px', color: '#c0d0f0',
      lineSpacing: 5,
      wordWrap: { width: pw - 144 },
    }).setOrigin(0, 0);

    this._htpPageNum = this.add.text(0, ph / 2 - 52, '', {
      fontFamily: '"Nunito", system-ui, sans-serif',
      fontSize: '13px', color: '#4a6080', fontStyle: 'bold',
    }).setOrigin(0.5, 0.5);

    const leftArrow  = this._makeArrowBtn(-pw / 2 + 28, 0, '‹', () => {
      if (this._htpPage > 0) { this._htpPage--; this._updateHTPPage(); }
    });
    const rightArrow = this._makeArrowBtn(pw / 2 - 28, 0, '›', () => {
      if (this._htpPage < this._htpPages.length - 1) { this._htpPage++; this._updateHTPPage(); }
    });

    const closeBtn = this._makeSettingsBtn(0, ph / 2 - 22, 'Close', () => {
      this._htpPanel.setVisible(false);
    });

    this._htpPanel.add([
      overlay, bg, titleLine,
      this._htpTitle, this._htpContent, this._htpPageNum,
      ...leftArrow, ...rightArrow, ...closeBtn,
    ]);
    this._updateHTPPage();
  }

  _makeArrowBtn(x, y, label, cb) {
    const r = 20;
    const bg = this.add.graphics();
    const drawArrow = (hovered) => {
      bg.clear();
      bg.fillStyle(hovered ? 0x2563eb : 0x1e3a6e, 1);
      bg.fillCircle(x, y, r);
    };
    drawArrow(false);
    const txt = this.add.text(x, y, label, {
      fontFamily: '"Fredoka One", system-ui, sans-serif', fontSize: '24px', color: '#94a3b8',
    }).setOrigin(0.5, 0.5);
    const zone = this.add.zone(x, y, r * 2, r * 2).setInteractive().setOrigin(0.5, 0.5);
    zone.on('pointerover', () => { drawArrow(true); txt.setColor('#ffffff'); this.game.canvas.style.cursor = 'pointer'; });
    zone.on('pointerout',  () => { drawArrow(false); txt.setColor('#94a3b8'); this.game.canvas.style.cursor = 'default'; });
    zone.on('pointerdown', cb);
    return [bg, txt, zone];
  }

  _updateHTPPage() {
    const page = this._htpPages[this._htpPage];
    this._htpTitle.setText(page.title);
    this._htpContent.setText(page.lines.join('\n'));
    this._htpPageNum.setText(`${this._htpPage + 1} / ${this._htpPages.length}`);
  }

  _showHowToPlay() {
    this._htpPage = 0;
    this._updateHTPPage();
    this._htpPanel.setVisible(true);
  }
}
