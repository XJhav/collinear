// ============================================================
// InventoryWindow
//
// Displays the player's tile inventory grouped by type.
// Tiles can be dragged out to equations or the tile selection
// sacrifice zone.
// ============================================================

import { TILE_COLORS, RARITY_GLOW, RARITY_LABEL_COLOR } from './TileColors.js';
import { tileRegistry } from '../game/TileRegistry.js';

const TILE_W   = 52;
const TILE_H   = 52;
const TILE_GAP = 6;
const COLS     = 5;
const SEC_PAD  = 8;
const HDR_H    = 22;

const SECTIONS = [
  { key: 'number',     label: 'Numbers' },
  { key: 'unary',      label: 'Unary Ops' },
  { key: 'binary',     label: 'Binary Ops' },
  { key: 'consumable', label: 'Consumables' },
];

export class InventoryWindow {
  /**
   * @param {Phaser.Scene} scene
   * @param {number} x y w h  panel area
   * @param {GameState} gameState
   * @param {function} onDragStart  cb(dragInfo)
   */
  constructor(scene, x, y, w, h, gameState, onDragStart) {
    this.scene      = scene;
    this.x          = x;
    this.y          = y;
    this.w          = w;
    this.h          = h;
    this.gameState  = gameState;
    this.onDragStart = onDragStart;
    this.interactive = true;

    this.container = scene.add.container(x, y);
    this.container.setDepth(10);

    // Background
    const bg = scene.add.rectangle(0, 0, w, h, 0x0d1520, 1).setOrigin(0, 0);
    this.container.add(bg);

    // Top border (accent line matching laser stripe style)
    const border = scene.add.rectangle(0, 0, w, 2, 0x1e2532).setOrigin(0, 0);
    this.container.add(border);

    this._maskShape = scene.add.graphics();
    this._maskShape.fillRect(x, y, w, h);
    const mask = this._maskShape.createGeometryMask();
    this.container.setMask(mask);

    this._contentCon = scene.add.container(0, 8);
    this.container.add(this._contentCon);

    this._scrollY   = 0;
    this._tileObjs  = []; // { go, tileId }

    this.rebuild();

    scene.input.on('wheel', (ptr, objs, dx, dy) => {
      const px = ptr.x, py = ptr.y;
      if (px >= x && px <= x + w && py >= y && py <= y + h) {
        this._scrollY = Phaser.Math.Clamp(this._scrollY - dy * 0.5, -(this._totalH - h + 20), 0);
        this._contentCon.setY(8 + this._scrollY);
      }
    });
  }

  setInteractive(enabled) {
    this.interactive = enabled;
    for (const { go } of this._tileObjs) {
      if (enabled) go.setInteractive();
      else go.disableInteractive();
    }
  }

  rebuild() {
    this._contentCon.removeAll(true);
    this._tileObjs = [];

    // Group inventory by type
    const groups = {};
    for (const sec of SECTIONS) groups[sec.key] = [];

    for (const tileId of this.gameState.inventory) {
      const def = tileRegistry.getById(tileId);
      if (!def) continue;
      if (groups[def.type]) groups[def.type].push(tileId);
    }

    let cy = SEC_PAD;
    for (const sec of SECTIONS) {
      const ids = groups[sec.key];
      if (ids.length === 0) continue;

      // Section header
      const hdr = this.scene.add.text(SEC_PAD, cy, sec.label, {
        fontFamily: '"Nunito", system-ui, sans-serif',
        fontSize: '12px',
        color: '#3b5280',
        fontStyle: 'bold',
      }).setOrigin(0, 0);
      this._contentCon.add(hdr);
      cy += HDR_H;

      // Tile grid
      let col = 0;
      for (let i = 0; i < ids.length; i++) {
        const tileId = ids[i];
        const def    = tileRegistry.getById(tileId);
        const tx     = SEC_PAD + col * (TILE_W + TILE_GAP);
        const ty     = cy;

        this._buildTile(def, tileId, tx, ty, 'inventory');
        col++;
        if (col >= COLS) { col = 0; cy += TILE_H + TILE_GAP; }
      }
      if (col > 0) cy += TILE_H + TILE_GAP;
      cy += SEC_PAD;
    }

    this._totalH = cy;
  }

  _buildTile(def, tileId, tx, ty, source, greyBg = false) {
    const scene  = this.scene;
    const colors = TILE_COLORS;
    const bgColor = greyBg ? 0x999999 : (colors[def.type]?.bg ?? 0xffffff);
    const textColor = greyBg ? '#ffffff' : ('#' + (colors[def.type]?.text ?? 0).toString(16).padStart(6, '0'));

    const g = scene.add.graphics();
    g.fillStyle(bgColor, 1);
    g.fillRoundedRect(tx, ty, TILE_W, TILE_H, 8);
    g.lineStyle(1.5, 0xffffff, 0.15);
    g.strokeRoundedRect(tx, ty, TILE_W, TILE_H, 8);

    // Rarity glow
    const glowColor = RARITY_GLOW[def.rarity];
    if (glowColor) {
      g.lineStyle(3, glowColor, 0.7);
      g.strokeRoundedRect(tx - 1, ty - 1, TILE_W + 2, TILE_H + 2, 9);
    }

    const label = def.displayLabel ?? def.label;
    const txt = scene.add.text(tx + TILE_W / 2, ty + TILE_H / 2 - 3, label, {
      fontFamily: 'Georgia, "Times New Roman", serif',
      fontSize: label.length > 4 ? '11px' : '16px',
      color: textColor,
      fontStyle: 'bold',
    }).setOrigin(0.5, 0.5);

    // Weight badge bottom right (skip consumables with weight 0)
    let wt = null;
    if (def.type !== 'consumable') {
      wt = scene.add.text(tx + TILE_W - 3, ty + TILE_H - 2, String(def.weight), {
        fontFamily: 'monospace', fontSize: '10px', color: '#333333',
      }).setOrigin(1, 1);
    }

    // Interactive zone (whole tile)
    const go = scene.add.zone(tx + TILE_W / 2, ty + TILE_H / 2, TILE_W, TILE_H)
      .setOrigin(0.5, 0.5)
      .setInteractive({ draggable: this.interactive });
    go.setData('tileId', tileId);
    go.setData('source', source);

    go.on('pointerover', () => {
      g.fillStyle(bgColor, 1);
      g.fillRoundedRect(tx, ty, TILE_W, TILE_H, 8);
      g.fillStyle(0xffffff, 0.3);
      g.fillRoundedRect(tx, ty, TILE_W, TILE_H, 8);
      scene.game.canvas.style.cursor = 'grab';
    });
    go.on('pointerout', () => {
      scene.game.canvas.style.cursor = 'default';
    });
    go.on('dragstart', (pointer) => {
      if (!this.interactive) return;
      this.onDragStart({
        tileId,
        source: { type: 'inventory', tileId },
        screenX: this.x + tx + TILE_W / 2,
        screenY: this.y + ty + TILE_H / 2 + this._contentCon.y,
      });
    });

    const objs = [g, txt, go];
    if (wt) objs.push(wt);
    for (const o of objs) this._contentCon.add(o);
    this._tileObjs.push({ go, tileId });
    return go;
  }

  /**
   * Build a standalone tile visual at absolute scene coords.
   * Used for drag ghost and tile selection display.
   */
  static buildTileVisual(scene, def, x, y, w = TILE_W, h = TILE_H, greyBg = false) {
    const colors  = TILE_COLORS;
    const bgColor = greyBg ? 0x999999 : (colors[def.type]?.bg ?? 0xffffff);
    const textColor= greyBg ? '#ffffff' : ('#' + (colors[def.type]?.text ?? 0).toString(16).padStart(6, '0'));

    const g = scene.add.graphics();
    g.fillStyle(bgColor, 1);
    g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 8);
    g.lineStyle(2, 0x000000, 1);
    g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 8);

    const glowColor = RARITY_GLOW[def.rarity];
    if (glowColor && !greyBg) {
      g.lineStyle(3, glowColor, 0.7);
      g.strokeRoundedRect(x - w / 2 - 1, y - h / 2 - 1, w + 2, h + 2, 9);
    }

    const label = def.displayLabel ?? def.label;
    const txt = scene.add.text(x, y - 3, label, {
      fontFamily: 'Georgia, "Times New Roman", serif',
      fontSize: label.length > 4 ? '13px' : '18px',
      color: textColor,
      fontStyle: 'bold',
    }).setOrigin(0.5, 0.5);

    const con = scene.add.container(x, y, [g, txt]);
    // Offset children back since container centers
    g.setPosition(-x, -y);
    txt.setPosition(0, -3);
    return con;
  }

  destroy() {
    this.container.destroy();
    this._maskShape.destroy();
  }
}

export { TILE_W, TILE_H };
