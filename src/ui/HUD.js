// ============================================================
// HUD — start wave button, wave indicator, incoming enemy
// tooltip, pause button, castle HP bar overlay
// ============================================================

import { TOTAL_WAVES } from '../Constants.js';

export class HUD {
  /**
   * @param {Phaser.Scene} scene
   * @param {number} fieldX fieldY fieldSize  field area on screen
   * @param {WaveManager} waveManager
   * @param {LaserManager} laserManager
   * @param {GameState} gameState
   * @param {function} onStartWave
   * @param {function} onPause
   * @param {function} onToggleFastForward
   */
  constructor(scene, fieldX, fieldY, fieldSize, waveManager, laserManager, gameState, onStartWave, onPause, onToggleFastForward) {
    this.scene              = scene;
    this.fieldX             = fieldX;
    this.fieldY             = fieldY;
    this.fieldSize          = fieldSize;
    this.waveManager        = waveManager;
    this.laserManager       = laserManager;
    this.gameState          = gameState;
    this.onStartWave        = onStartWave;
    this.onPause            = onPause;
    this.onToggleFastForward = onToggleFastForward;

    this._tooltipVisible = false;
    this._tooltip = null;
    this._fastForward = false;

    this._build();
  }

  _build() {
    const scene = this.scene;
    const fx = this.fieldX, fy = this.fieldY, fs = this.fieldSize;
    const cx = fx + fs / 2;

    // --- Start Wave button (top center of field) ---
    const btnW = 140, btnH = 38;
    const btnX = cx, btnY = fy + 28;

    this._btnBg = scene.add.graphics().setDepth(5);
    this._btnLabel = scene.add.text(btnX, btnY, 'Start Wave', {
      fontFamily: '"Fredoka One", system-ui, sans-serif',
      fontSize: '18px',
      color: '#ffffff',
    }).setOrigin(0.5, 0.5).setDepth(6);

    this._btnZone = scene.add.zone(btnX, btnY, btnW, btnH)
      .setOrigin(0.5, 0.5)
      .setInteractive()
      .setDepth(6);

    this._btnZone.on('pointerover', () => this._updateBtn(true));
    this._btnZone.on('pointerout',  () => this._updateBtn(false));
    this._btnZone.on('pointerdown', () => {
      if (this._btnEnabled) this.onStartWave();
    });

    this._drawBtn(false, true);

    // --- Wave indicator (top right of field) ---
    this._waveText = scene.add.text(fx + fs - 10, fy + 12, `1/${TOTAL_WAVES}`, {
      fontFamily: '"Nunito", system-ui, sans-serif',
      fontSize: '15px',
      color: '#3b5280',
      fontStyle: 'bold',
    }).setOrigin(1, 0).setDepth(5);

    // --- Incoming enemy warning (near start of path) ---
    // Will be positioned at start of path in GameScene
    this._warningCon = scene.add.container(0, 0).setDepth(5);
    const warnBg = scene.add.circle(0, 0, 14, 0xff0000, 0.85);
    const warnTxt = scene.add.text(0, 0, '!', {
      fontFamily: 'Georgia, serif',
      fontSize: '16px',
      color: '#ffffff',
      fontStyle: 'bold',
    }).setOrigin(0.5, 0.5);
    this._warningCon.add([warnBg, warnTxt]);
    this._warningCon.setVisible(false);

    // Tooltip container
    this._tooltip = scene.add.container(0, 0).setDepth(50).setVisible(false);

    this._warningCon.setInteractive(new Phaser.Geom.Circle(0, 0, 14), Phaser.Geom.Circle.Contains);
    this._warningCon.on('pointerover', () => this._showTooltip());
    this._warningCon.on('pointerout',  () => this._hideTooltip());

    // --- Pause button (top-left of field) ---
    const pauseBtn = scene.add.text(fx + 10, fy + 12, '⏸', {
      fontFamily: 'monospace',
      fontSize: '20px',
      color: '#3b5280',
    }).setOrigin(0, 0).setDepth(5).setInteractive();

    pauseBtn.on('pointerover', () => { pauseBtn.setTint(0x6b9fe0); scene.game.canvas.style.cursor = 'pointer'; });
    pauseBtn.on('pointerout',  () => { pauseBtn.clearTint(); scene.game.canvas.style.cursor = 'default'; });
    pauseBtn.on('pointerdown', () => this.onPause());

    this._pauseBtn = pauseBtn;

    // --- Fast-forward button (top-center of field, shown during waves) ---
    const ffW = 120, ffH = 38;
    const ffX = cx, ffY = btnY;

    this._ffBg = scene.add.graphics().setDepth(5);
    this._ffLabel = scene.add.text(ffX, ffY, '⏩ 2×', {
      fontFamily: '"Fredoka One", system-ui, sans-serif',
      fontSize: '18px',
      color: '#ffffff',
    }).setOrigin(0.5, 0.5).setDepth(6);

    this._ffZone = scene.add.zone(ffX, ffY, ffW, ffH)
      .setOrigin(0.5, 0.5).setInteractive().setDepth(6);

    this._ffZone.on('pointerover', () => this._drawFF(true));
    this._ffZone.on('pointerout',  () => this._drawFF(false));
    this._ffZone.on('pointerdown', () => {
      this._fastForward = !this._fastForward;
      this._drawFF(false);
      if (this.onToggleFastForward) this.onToggleFastForward(this._fastForward);
    });

    this._ffBg.setVisible(false);
    this._ffLabel.setVisible(false);
    this._ffZone.setVisible(false);
    this._drawFF(false);
  }

  _drawFF(hovered) {
    const cx = this.fieldX + this.fieldSize / 2;
    const cy = this.fieldY + 28;
    const ffW = 120, ffH = 38;
    this._ffBg.clear();
    const active = this._fastForward;
    let color;
    if (active && hovered)      color = 0xb45309;
    else if (active)            color = 0xd97706;
    else if (hovered)           color = 0x1d4ed8;
    else                        color = 0x1e3a6e;
    this._ffBg.fillStyle(color, 1);
    this._ffBg.fillRoundedRect(cx - ffW / 2, cy - ffH / 2, ffW, ffH, 10);
    this._ffLabel.setText(active ? '⏩ 2× ON' : '⏩ 2×');
  }

  setWarningPos(sx, sy) {
    this._warningCon.setPosition(sx, sy);
    this._warningCon.setVisible(true);
  }

  _showTooltip() {
    const scene = this.scene;
    this._tooltip.removeAll(true);

    const summary = this.waveManager.incomingEnemySummary;
    if (!summary.length) return;

    const pad = 10, lineH = 28;
    const tooltipH = summary.length * lineH + pad * 2;
    const tooltipW = 160;

    const bg = scene.add.rectangle(0, 0, tooltipW, tooltipH, 0x111827, 0.97)
      .setOrigin(0, 0);
    bg.setStrokeStyle(1, 0x2a3650);
    this._tooltip.add(bg);

    for (let i = 0; i < summary.length; i++) {
      const { type, count } = summary[i];
      const label = `× ${count}  ${type.replace(/_/g, ' ')}`;
      const t = scene.add.text(pad, pad + i * lineH + lineH / 2, label, {
        fontFamily: '"Nunito", system-ui, sans-serif',
        fontSize: '13px',
        color: '#c0d0f0',
        fontStyle: 'bold',
      }).setOrigin(0, 0.5);
      this._tooltip.add(t);
    }

    // Position tooltip near warning icon
    const wx = this._warningCon.x;
    const wy = this._warningCon.y;
    this._tooltip.setPosition(wx + 20, wy - tooltipH / 2);
    this._tooltip.setVisible(true);
  }

  _hideTooltip() {
    this._tooltip.setVisible(false);
  }

  update(selectingTile = false) {
    const wave    = this.waveManager.currentWave;
    const active  = this.waveManager.waveActive;
    const compile = this.laserManager.allCompile();
    const enabled = !active && !selectingTile && compile && wave < TOTAL_WAVES;

    this._btnEnabled = enabled;

    // Show start-wave button when not in a wave; show FF button when in a wave
    const showStart = !active;
    this._btnBg.setVisible(showStart);
    this._btnLabel.setVisible(showStart);
    this._btnZone.setVisible(showStart);
    if (showStart) this._drawBtn(false, enabled);

    const showFF = active;
    this._ffBg.setVisible(showFF);
    this._ffLabel.setVisible(showFF);
    this._ffZone.setVisible(showFF);
    if (!showFF && this._fastForward) {
      // Wave ended — reset fast forward
      this._fastForward = false;
      if (this.onToggleFastForward) this.onToggleFastForward(false);
      this._drawFF(false);
    }

    this._waveText.setText(`${Math.max(1, wave)}/${TOTAL_WAVES}`);

    // Show/hide warning (between waves)
    if (!active) {
      this._warningCon.setVisible(true);
    } else {
      this._warningCon.setVisible(false);
      this._hideTooltip();
    }
  }

  _drawBtn(hovered, enabled) {
    const scene = this.scene;
    const btnX = this.fieldX + this.fieldSize / 2;
    const btnY = this.fieldY + 28;
    const btnW = 140, btnH = 38;
    this._btnBg.clear();

    if (!enabled) {
      this._btnBg.fillStyle(0x888888, 0.7);
      this._btnLabel.setColor('#aaaaaa');
    } else if (hovered) {
      this._btnBg.fillStyle(0x2a8c2a, 1);
      this._btnLabel.setColor('#ffffff');
    } else {
      this._btnBg.fillStyle(0x33aa33, 1);
      this._btnLabel.setColor('#ffffff');
    }
    this._btnBg.fillRoundedRect(btnX - btnW / 2, btnY - btnH / 2, btnW, btnH, 10);
    this._btnBg.lineStyle(2, 0x111111, 0.8);
    this._btnBg.strokeRoundedRect(btnX - btnW / 2, btnY - btnH / 2, btnW, btnH, 10);
  }

  _updateBtn(hovered) {
    this._drawBtn(hovered, this._btnEnabled);
    this.scene.game.canvas.style.cursor = (hovered && this._btnEnabled) ? 'pointer' : 'default';
  }

  showErrorFlash() {
    // Shake the start wave button briefly
    const btnX = this.fieldX + this.fieldSize / 2;
    const btnY = this.fieldY + 28;
    this.scene.tweens.add({
      targets: this._btnLabel,
      x: btnX + 5,
      duration: 50,
      yoyo: true,
      repeat: 3,
      onComplete: () => this._btnLabel.setX(btnX),
    });
  }

  destroy() {
    this._btnBg.destroy();
    this._btnLabel.destroy();
    this._btnZone.destroy();
    this._ffBg.destroy();
    this._ffLabel.destroy();
    this._ffZone.destroy();
    this._waveText.destroy();
    this._warningCon.destroy();
    this._tooltip.destroy();
    this._pauseBtn.destroy();
  }
}
