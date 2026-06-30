// ============================================================
// PauseMenu / SettingsPanel — shared settings UI
// ============================================================

export class PauseMenu {
  /**
   * @param {Phaser.Scene} scene
   * @param {GameState} gameState
   * @param {function} onResume
   * @param {function} onMainMenu
   */
  constructor(scene, gameState, onResume, onMainMenu) {
    this.scene     = scene;
    this.gameState = gameState;
    this.onResume  = onResume;
    this.onMainMenu = onMainMenu;
    this._visible  = false;

    this._build();
    this.hide();
  }

  _build() {
    const scene = this.scene;
    const cx = scene.scale.width / 2;
    const cy = scene.scale.height / 2;

    this._con = scene.add.container(cx, cy).setDepth(500);

    // Dim overlay
    this._overlay = scene.add.rectangle(0, 0, scene.scale.width * 2, scene.scale.height * 2, 0x000000, 0.6)
      .setDepth(499);

    // Panel
    const panW = 340, panH = 300;
    const bg = scene.add.graphics();
    bg.fillStyle(0x111827, 1);
    bg.fillRoundedRect(-panW / 2, -panH / 2, panW, panH, 16);
    bg.lineStyle(1.5, 0x2a3650, 1);
    bg.strokeRoundedRect(-panW / 2, -panH / 2, panW, panH, 16);
    this._con.add(bg);

    // Title
    const title = scene.add.text(0, -panH / 2 + 30, 'Paused', {
      fontFamily: '"Fredoka One", system-ui, sans-serif',
      fontSize: '28px',
      color: '#f0f6ff',
    }).setOrigin(0.5, 0.5);
    this._con.add(title);

    // Volume label
    const volLabel = scene.add.text(-panW / 2 + 24, -40, 'Volume', {
      fontFamily: '"Nunito", system-ui, sans-serif',
      fontSize: '15px',
      color: '#94a3b8',
      fontStyle: 'bold',
    }).setOrigin(0, 0.5);
    this._con.add(volLabel);

    // Volume slider (simple interactive bar)
    const sliderTrackW = 160;
    const sliderX = panW / 2 - sliderTrackW - 24;
    const sliderY = -40;

    const track = scene.add.graphics();
    track.fillStyle(0x1e2532, 1);
    track.fillRoundedRect(sliderX, sliderY - 4, sliderTrackW, 8, 4);
    this._con.add(track);

    this._sliderFill = scene.add.graphics();
    this._con.add(this._sliderFill);

    this._sliderKnob = scene.add.circle(0, sliderY, 10, 0x3399ff, 1);
    this._con.add(this._sliderKnob);

    this._sliderX      = sliderX;
    this._sliderTrackW = sliderTrackW;
    this._sliderY      = sliderY;
    this._updateSlider();

    // Slider interaction
    const sliderZone = scene.add.zone(sliderX + sliderTrackW / 2, sliderY, sliderTrackW + 20, 28)
      .setOrigin(0.5, 0.5).setInteractive({ draggable: true });
    this._con.add(sliderZone);

    sliderZone.on('drag', (ptr, lx) => {
      const t = Phaser.Math.Clamp((lx - sliderX) / sliderTrackW, 0, 1);
      this.gameState.volume = t;
      this._updateSlider();
      scene.sound.setVolume(t);
    });

    // Mute button
    this._muteBtn = this._makeButton(scene, 0, 20, 'Mute', () => {
      this.gameState.muted = !this.gameState.muted;
      scene.sound.setMute(this.gameState.muted);
      this._muteBtn.label.setText(this.gameState.muted ? 'Unmute' : 'Mute');
    });
    this._con.add(this._muteBtn.con);

    // Resume button
    const resumeBtn = this._makeButton(scene, 0, 80, 'Resume', () => {
      this.hide();
      this.onResume();
    });
    this._con.add(resumeBtn.con);

    // Main menu button
    const menuBtn = this._makeButton(scene, 0, 130, 'Main Menu', () => {
      this.hide();
      this.onMainMenu();
    });
    this._con.add(menuBtn.con);
  }

  _updateSlider() {
    const t = this.gameState.volume;
    this._sliderFill.clear();
    this._sliderFill.fillStyle(0x3399ff, 1);
    this._sliderFill.fillRoundedRect(
      this._sliderX, this._sliderY - 4,
      this._sliderTrackW * t, 8, 4
    );
    this._sliderKnob.setX(this._sliderX + this._sliderTrackW * t);
  }

  _makeButton(scene, x, y, label, cb) {
    const btnW = 180, btnH = 36;
    const bg = scene.add.graphics();
    bg.fillStyle(0x1d4ed8, 1);
    bg.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 10);

    const txt = scene.add.text(0, 0, label, {
      fontFamily: '"Fredoka One", system-ui, sans-serif',
      fontSize: '17px',
      color: '#ffffff',
    }).setOrigin(0.5, 0.5);

    const zone = scene.add.zone(0, 0, btnW, btnH).setInteractive().setOrigin(0.5, 0.5);
    zone.on('pointerover', () => { bg.clear(); bg.fillStyle(0x2563eb, 1); bg.fillRoundedRect(-btnW/2, -btnH/2, btnW, btnH, 10); scene.game.canvas.style.cursor = 'pointer'; });
    zone.on('pointerout',  () => { bg.clear(); bg.fillStyle(0x1d4ed8, 1); bg.fillRoundedRect(-btnW/2, -btnH/2, btnW, btnH, 10); scene.game.canvas.style.cursor = 'default'; });
    zone.on('pointerdown', () => cb());

    const con = scene.add.container(x, y, [bg, txt, zone]);
    return { con, label: txt };
  }

  show() {
    this._visible = true;
    this._con.setVisible(true);
    this._overlay.setVisible(true);
  }

  hide() {
    this._visible = false;
    this._con.setVisible(false);
    this._overlay.setVisible(false);
  }

  get visible() { return this._visible; }

  destroy() {
    this._con.destroy();
    this._overlay.destroy();
  }
}
