// ============================================================
// GameScene — the main gameplay scene.
//
// Layout (landscape):
//   [  Field (square)  ] [ Equations (top-right) ]
//                        [ Inventory  (bot-right) ]
//
// Manages all game systems and coordinates UI components.
// ============================================================

import Phaser from 'phaser';
import { GameState }       from '../game/GameState.js';
import { LaserManager }    from '../game/LaserManager.js';
import { EnemyManager }    from '../game/EnemyManager.js';
import { WaveManager }     from '../game/WaveManager.js';
import { tileRegistry }    from '../game/TileRegistry.js';
import { makeNumber }      from '../game/ExpressionNode.js';
import { FieldRenderer }   from '../ui/FieldRenderer.js';
import { EquationsWindow } from '../ui/EquationsWindow.js';
import { InventoryWindow } from '../ui/InventoryWindow.js';
import { TileSelectionUI } from '../ui/TileSelectionUI.js';
import { HUD }             from '../ui/HUD.js';
import { DamageNumbers }   from '../ui/DamageNumbers.js';
import { PauseMenu }       from '../ui/PauseMenu.js';
import { TILE_COLORS }     from '../ui/TileColors.js';
import mapsData            from '../data/maps.json';
import { TILES_TO_CHOOSE_FROM, LASER_UNLOCK_WAVES, TOTAL_WAVES } from '../Constants.js';

export class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameScene' });
    this._dragging = null; // active drag state
    this._ghost    = null; // drag ghost visual
  }

  init(data) {
    this._mapKey = data?.mapKey ?? 'easy';
  }

  create() {
    const W = this.scale.width;
    const H = this.scale.height;

    // ---- Layout -------------------------------------------------
    this._fieldSize   = H;
    this._fieldX      = 0;
    this._fieldY      = 0;
    this._panelX      = H;
    this._panelW      = W - H;
    this._eqH         = H / 2;
    this._invH        = H / 2;

    // ---- Game systems -------------------------------------------
    this._state        = new GameState();
    this._state.mapKey = this._mapKey;
    this._lasers       = new LaserManager();
    this._enemies      = new EnemyManager();
    this._waves        = new WaveManager();

    // Give player the first laser
    this._lasers.addLaser();

    // Tiles that start in equations are NOT in inventory
    // (the 0,1,2 tiles are owned by the equations)

    // Map path
    const mapDef = mapsData[this._mapKey] ?? mapsData.easy;
    this._path   = mapDef.path;

    // ---- Field renderer -----------------------------------------
    this._field = new FieldRenderer(
      this, this._fieldX, this._fieldY, this._fieldSize,
      this._path, this._lasers, this._enemies, this._state
    );
    this._field.addAxisLabels();

    // ---- Equations window (top-right) ---------------------------
    this._eqWin = new EquationsWindow(
      this,
      this._panelX, 0, this._panelW, this._eqH,
      this._lasers,
      (dragInfo) => this._onTileDragStart(dragInfo),
      (tileId, source, eq) => this._onEquationChange(tileId, source, eq)
    );

    // ---- Inventory window (bottom-right) ------------------------
    this._invWin = new InventoryWindow(
      this,
      this._panelX, this._eqH, this._panelW, this._invH,
      this._state,
      (dragInfo) => this._onTileDragStart(dragInfo)
    );

    // ---- HUD ----------------------------------------------------
    this._fastForward = false;
    this._hud = new HUD(
      this,
      this._fieldX, this._fieldY, this._fieldSize,
      this._waves, this._lasers, this._state,
      () => this._startWave(),
      () => this._togglePause(),
      (on) => { this._fastForward = on; }
    );

    // Warning icon at start of path
    const pathStart = this._path[0];
    const { x: wx, y: wy } = this._field.gridToScreen(pathStart.x, pathStart.y);
    this._hud.setWarningPos(wx - 20, wy - 20);

    // ---- Pause menu ---------------------------------------------
    this._pause = new PauseMenu(
      this, this._state,
      () => this._resume(),
      () => this.scene.start('MainMenuScene')
    );

    // ---- Tile selection UI --------------------------------------
    this._tileSelect = new TileSelectionUI(
      this,
      this._fieldX + this._fieldSize / 2, this._fieldY + this._fieldSize / 2 - 40,
      (def) => this._onTilePicked(def),
      (sacrificeId) => this._onReroll(sacrificeId)
    );

    // ---- Drag-drop input setup ----------------------------------
    this._setupDragDrop();

    // ---- Enemy manager callbacks ---------------------------------
    this._enemies.onEnemyReachEnd((enemy) => {
      this._state.damageCastle(enemy.damage);
      this.sound.play('enemy_die', { volume: this._state.muted ? 0 : this._state.volume * 0.5 });
      if (!this._state.castleAlive) {
        this._gameOver();
      }
    });

    this._enemies.onEnemyDie((enemy) => {
      this._state.enemiesKilled++;
      this.sound.play('enemy_die', { volume: this._state.muted ? 0 : this._state.volume * 0.6 });
    });

    this._enemies.onSpawnEnemy((enemy) => {});

    // ---- Damage numbers ------------------------------------------
    this._dmgNumbers = new DamageNumbers(this);

    // ---- Game clock ----------------------------------------------
    this._waveTime      = 0;
    this._paused        = false;
    this._gameEnded     = false;
    this._selectingTile = false;

    // Castle HP display
    this._buildCastleHPLabel();

    // Rebuild laser preview curves
    this._lasers.updatePreview(0);
    this._field.update(0, 0, false);
  }

  _buildCastleHPLabel() {
    this._castleHpText = this.add.text(
      this._fieldX + 4, this._fieldY + this._fieldSize - 16,
      `Castle HP: ${this._state.castleHp}/${this._state.castleMaxHp}`,
      { fontFamily: '"Nunito", system-ui, sans-serif', fontSize: '12px', color: '#3b5280', fontStyle: 'bold' }
    ).setOrigin(0, 1).setDepth(5);
  }

  // ---- Main update loop ----------------------------------------

  update(time, delta) {
    if (this._paused || this._gameEnded) return;
    const dt = (delta / 1000) * (this._fastForward ? 2 : 1);

    this._hud.update(this._selectingTile);

    if (this._waves.waveActive) {
      this._waveTime += dt;

      // Update enemies
      this._enemies.update(dt);

      // Update lasers (fire, hit detection)
      const hits = this._lasers.update(dt, this._enemies.enemies);

      // Spawn floating damage numbers
      for (const hit of hits) {
        const { x: sx, y: sy } = this._field.gridToScreen(hit.hitPos.x, hit.hitPos.y);
        this._dmgNumbers.spawn(sx, sy, hit.damage);
      }

      // Play pew sound on any hit (debounced)
      if (hits.length > 0 && !this._pewCooldown) {
        this._pewCooldown = true;
        this.time.delayedCall(100, () => this._pewCooldown = false);
        this.sound.play('pew', { volume: this._state.muted ? 0 : this._state.volume * 0.4 });
      }

      // Check wave complete
      if (this._enemies.waveFinished) {
        this._onWaveComplete();
      }
    } else {
      this._waveTime = 0;
      this._lasers.updatePreview(time / 1000);
    }

    // Update field renderer
    this._field.update(dt, this._waveTime, this._waves.waveActive);

    // Update castle HP label
    this._castleHpText.setText(`Castle HP: ${this._state.castleHp}/${this._state.castleMaxHp}`);

    // Move drag ghost
    if (this._ghost && this._dragging) {
      const ptr = this.input.activePointer;
      this._ghost.setPosition(ptr.x, ptr.y);
    }
  }

  // ---- Wave management -----------------------------------------

  _startWave() {
    if (this._waves.waveActive || this._selectingTile) return;
    if (!this._lasers.allCompile()) {
      this._hud.showErrorFlash();
      this.sound.play('error', { volume: this._state.muted ? 0 : this._state.volume });
      return;
    }

    const { enemies, spawnInterval } = this._waves.startWave();
    this._enemies.startWave(enemies, spawnInterval, this._path);
    this._lasers.startWave();

    // Disable tile dragging during wave
    this._eqWin.setInteractive(false);
    this._invWin.setInteractive(false);
    this._waveTime = 0;
    this._pewCooldown = false;
  }

  _onWaveComplete() {
    const completedWave = this._waves.currentWave;
    this._waves.waveFinished();
    this._lasers.stopWave();
    this._enemies.stopWave();
    this._state.wavesCleared++;
    this._fastForward = false;

    // Re-enable dragging
    this._eqWin.setInteractive(true);
    this._invWin.setInteractive(true);

    if (completedWave >= TOTAL_WAVES) {
      // Final wave done → win
      this._gameWin();
      return;
    }

    // Show tile selection — keep inventory/equations draggable so sacrifice works
    const offered = tileRegistry.pickRandom(TILES_TO_CHOOSE_FROM);
    this._offeredTiles = offered;
    this._pendingLaserUnlock = this._waves.isLaserUnlockWave(completedWave);
    this._selectingTile = true;

    this._tileSelect.show(offered);
  }

  _onTilePicked(def) {
    // Add tile to inventory
    this._state.addToInventory(def.id);
    this._invWin.rebuild();

    this._finishTileSelection();
  }

  _finishTileSelection() {
    this._selectingTile = false;
    this._invWin.rebuild();

    // Laser unlock after tile selection (waves 5 and 15)
    if (this._pendingLaserUnlock) {
      this._pendingLaserUnlock = false;
      this._unlockNewLaser();
    }
  }

  _unlockNewLaser() {
    const laser = this._lasers.addLaser();
    this._eqWin.rebuild();

    // Show brief announcement
    const ann = this.add.text(
      this._fieldX + this._fieldSize / 2,
      this._fieldY + this._fieldSize / 2,
      '✨ New Laser Unlocked! ✨',
      {
        fontFamily: '"Comic Sans MS", cursive',
        fontSize: '28px',
        color: '#ffdd00',
        stroke: '#333333',
        strokeThickness: 4,
      }
    ).setOrigin(0.5, 0.5).setDepth(300).setAlpha(0);

    this.tweens.add({
      targets: ann,
      alpha: 1,
      y: this._fieldY + this._fieldSize / 2 - 40,
      duration: 600,
      ease: 'Power2',
      yoyo: true,
      hold: 1200,
      onComplete: () => ann.destroy(),
    });
  }

  // ---- Drag-drop logic -----------------------------------------

  _setupDragDrop() {
    // Global pointer events for drag
    this.input.on('pointermove', (ptr) => {
      if (this._ghost && this._dragging) {
        this._ghost.setPosition(ptr.x, ptr.y);
      }
    });

    this.input.on('pointerup', (ptr) => {
      if (!this._dragging) return;
      this._handleDrop(ptr.x, ptr.y);
    });
  }

  _onTileDragStart(dragInfo) {
    // dragInfo: { tileId, source, screenX, screenY }
    this._dragging = dragInfo;

    // Build ghost visual
    if (this._ghost) this._ghost.destroy();
    const def = tileRegistry.getById(dragInfo.tileId);
    if (!def) return;

    const colors  = TILE_COLORS;
    const bgColor = colors[def.type]?.bg ?? 0xffffff;
    const g = this.add.graphics().setDepth(1000);
    g.fillStyle(bgColor, 0.85);
    g.fillRoundedRect(-26, -26, 52, 52, 8);
    g.lineStyle(2, 0x000000, 1);
    g.strokeRoundedRect(-26, -26, 52, 52, 8);
    const t = this.add.text(0, -3, def.displayLabel ?? def.label, {
      fontFamily: 'Georgia, serif', fontSize: '16px',
      color: '#' + (colors[def.type]?.text ?? 0).toString(16).padStart(6,'0'),
      fontStyle: 'bold',
    }).setOrigin(0.5, 0.5).setDepth(1001);

    this._ghost = this.add.container(dragInfo.screenX, dragInfo.screenY, [g, t]).setDepth(1000);

    // Show highlights in equations window
    this._eqWin.showHighlights(dragInfo.tileId);
  }

  _handleDrop(px, py) {
    if (!this._dragging) return;
    const { tileId, source } = this._dragging;
    const def = tileRegistry.getById(tileId);

    // Cleanup
    if (this._ghost) { this._ghost.destroy(); this._ghost = null; }
    this._eqWin.clearHighlights();
    this._dragging = null;

    if (!def) return;

    // --- Consumable: castle HP ---
    if (def.type === 'consumable' && def.consumableType === 'castleHp') {
      const bounds = this._field.castleScreenBounds();
      if (bounds.contains(px, py)) {
        this._state.healCastle(def.amount);
        if (source.type === 'inventory') {
          this._state.removeFromInventory(tileId);
        } else if (source.type === 'equation') {
          this._eqWin.removeTileAt(source.eq, source.path);
        }
        this._invWin.rebuild();
        this._eqWin.rebuild();
        this.sound.play('pop', { volume: this._state.muted ? 0 : this._state.volume });
        return;
      }
    }

    // --- Sacrifice zone (tile selection UI) ---
    const sacZone = this._tileSelect.sacrificeZone;
    if (sacZone) {
      const sb = sacZone.getBounds();
      // Convert to world space
      const sacCon = this._tileSelect._sacrificeZone?.con;
      if (sacCon) {
        const wx = sacCon.x + sacZone.x - sacZone.width / 2;
        const wy = sacCon.y + sacZone.y - sacZone.height / 2;
        const sacBounds = new Phaser.Geom.Rectangle(wx, wy, sacZone.width, sacZone.height);
        if (Phaser.Geom.Rectangle.Contains(sacBounds, px, py)) {
          if (source.type === 'inventory') {
            this._state.removeFromInventory(tileId);
          } else if (source.type === 'equation') {
            this._eqWin.removeTileAt(source.eq, source.path);
            this._eqWin.rebuild();
          }
          this._invWin.rebuild();
          this._tileSelect.reroll(tileId);
          this.sound.play('pop', { volume: this._state.muted ? 0 : this._state.volume });
          return;
        }
      }
    }

    // --- Drop onto equations window ---
    const eqBounds = new Phaser.Geom.Rectangle(this._panelX, 0, this._panelW, this._eqH);
    if (Phaser.Geom.Rectangle.Contains(eqBounds, px, py)) {
      const accepted = this._eqWin.handleDrop(px, py, tileId, source);
      if (accepted) {
        // Consumable tiles are consumed (not placed in AST), so always remove from source
        const isConsumable = def.type === 'consumable';
        // Remove tile from its source AFTER successful placement
        if (source.type === 'inventory') {
          this._state.removeFromInventory(tileId);
        } else if (source.type === 'equation') {
          if (isConsumable) {
            // Consumable used: just remove from equation position (the node itself)
            this._eqWin.removeTileAt(source.eq, source.path);
          } else {
            // Tile moved within equations: clear old position, children go to inventory
            const allIds = this._eqWin.removeTileAt(source.eq, source.path);
            let skippedSelf = false;
            for (const id of allIds) {
              if (!skippedSelf && id === tileId) { skippedSelf = true; continue; }
              this._state.addToInventory(id);
            }
          }
        }
        this._invWin.rebuild();
        this.sound.play('pop', { volume: this._state.muted ? 0 : this._state.volume });
      } else {
        this.sound.play('error', { volume: this._state.muted ? 0 : this._state.volume * 0.6 });
      }
      return;
    }

    // --- Drop onto inventory (remove from equation) ---
    const invBounds = new Phaser.Geom.Rectangle(this._panelX, this._eqH, this._panelW, this._invH);
    if (Phaser.Geom.Rectangle.Contains(invBounds, px, py)) {
      if (source.type === 'equation') {
        const returnedIds = this._eqWin.removeTileAt(source.eq, source.path);
        for (const id of returnedIds) this._state.addToInventory(id);
        this._invWin.rebuild();
        this.sound.play('error', { volume: this._state.muted ? 0 : this._state.volume * 0.4 });
      }
      // Dragging from inventory to inventory → snap back (no action)
      return;
    }
    // Dropped nowhere valid → snap back silently
  }

  // Source removal is now handled inline in _handleDrop to avoid duplication.

  // ---- Pause / resume ------------------------------------------

  _togglePause() {
    if (this._paused) this._resume();
    else this._pauseGame();
  }

  _pauseGame() {
    this._paused = true;
    this._pause.show();
    if (this._waves.waveActive) {
      this._lasers.stopWave();
      // Don't reset wave — just freeze
    }
  }

  _resume() {
    this._paused = false;
    this._pause.hide();
    if (this._waves.waveActive) {
      this._lasers.startWave();
    }
  }

  // ---- Win / lose ----------------------------------------------

  _gameOver() {
    if (this._gameEnded) return;
    this._gameEnded = true;
    this._lasers.stopWave();
    this.time.delayedCall(800, () => {
      this.scene.start('LoseScene', { state: this._state });
    });
  }

  _gameWin() {
    if (this._gameEnded) return;
    this._gameEnded = true;
    this._lasers.stopWave();
    this.time.delayedCall(800, () => {
      this.scene.start('WinScene', { state: this._state });
    });
  }

  _onReroll(sacrificeId) {
    const newDefs = tileRegistry.pickRandom(TILES_TO_CHOOSE_FROM);
    this._offeredTiles = newDefs;
    return newDefs;
  }

  _onEquationChange(tileId, source, eq) {
    // Called by EquationsWindow when a tile is successfully placed in an equation
    // (the actual removal from source is handled by _removeFromSource in _handleDrop)
    this._eqWin.rebuild();
  }

  shutdown() {
    this._field?.destroy();
    this._eqWin?.destroy();
    this._invWin?.destroy();
    this._hud?.destroy();
    this._pause?.destroy();
    this._tileSelect?.destroy();
    if (this._ghost) this._ghost.destroy();
  }
}
