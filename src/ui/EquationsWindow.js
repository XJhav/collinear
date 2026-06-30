// ============================================================
// EquationsWindow
//
// Renders all laser equations as interactive token rows.
// Each equation is displayed as a label ("y₁=") followed by
// token blocks (Desmos-style linear display).  Tiles can be
// dragged in from inventory or dragged out to inventory.
// ============================================================

import { TILE_COLORS, RARITY_GLOW } from './TileColors.js';
import { nodeToString, isComplete } from '../game/ExpressionNode.js';
import { tileRegistry } from '../game/TileRegistry.js';

const TOKEN_H   = 34;   // token block height
const TOKEN_PAD = 4;    // horizontal padding inside token
const TOKEN_GAP = 3;    // gap between tokens
const ROW_H     = TOKEN_H + 12; // row height
const LABEL_W   = 60;   // width of "y₁=" label
const LEFT_PAD  = 8;

/**
 * @param {Phaser.Scene} scene
 * @param {number} x  top-left x of panel
 * @param {number} y  top-left y of panel
 * @param {number} w  panel width
 * @param {number} h  panel height
 * @param {LaserManager} laserManager
 * @param {function} onDragStart  cb(dragInfo) — called when user starts dragging a tile
 * @param {function} onEquationChange  cb() — called when an equation changes
 */
export class EquationsWindow {
  constructor(scene, x, y, w, h, laserManager, onDragStart, onEquationChange) {
    this.scene           = scene;
    this.x               = x;
    this.y               = y;
    this.w               = w;
    this.h               = h;
    this.laserManager    = laserManager;
    this.onDragStart     = onDragStart;
    this.onEquationChange = onEquationChange;
    this.interactive     = true; // false during wave

    // Root container
    this.container = scene.add.container(x, y);
    this.container.setDepth(10);

    // Background
    this._bg = scene.add.rectangle(0, 0, w, h, 0x111827, 1).setOrigin(0, 0);
    this.container.add(this._bg);

    // Scroll mask (simple clip)
    this._maskShape = scene.add.graphics();
    this._maskShape.fillRect(x, y, w, h);
    const mask = this._maskShape.createGeometryMask();
    this.container.setMask(mask);

    this._scrollY    = 0;
    this._contentContainer = scene.add.container(0, 0);
    this.container.add(this._contentContainer);

    // All token objects keyed by 'laserIdx-eqKind-path'
    this._tokenObjects = [];

    // Equation row bounds for whole-row capacity drop
    this._rowBounds = []; // [{eq, startY, endY}]

    // Currently highlighted drop zones
    this._highlights = [];

    this.rebuild();

    // Scroll on wheel
    scene.input.on('wheel', (ptr, objs, dx, dy) => {
      const px = ptr.x, py = ptr.y;
      if (px >= x && px <= x + w && py >= y && py <= y + h) {
        this._scrollY = Phaser.Math.Clamp(this._scrollY - dy * 0.5, -(this._totalContentH - h + 20), 0);
        this._contentContainer.setY(this._scrollY);
      }
    });
  }

  setInteractive(enabled) {
    this.interactive = enabled;
    // Re-enable/disable all token interactivity
    for (const tok of this._tokenObjects) {
      if (enabled) tok.go?.setInteractive();
      else tok.go?.disableInteractive();
    }
  }

  /** Rebuild the entire equation display from scratch */
  rebuild() {
    this._contentContainer.removeAll(true);
    this._tokenObjects = [];
    this._rowBounds = [];

    let cy = 8; // current y inside content

    for (const laser of this.laserManager.lasers) {
      // Laser divider bar (colored stripe)
      if (laser.index > 1) {
        const bar = this.scene.add.rectangle(0, cy, this.w, 4, 0x1e2532).setOrigin(0, 0);
        this._contentContainer.add(bar);
        cy += 8;
      }

      // Colored left stripe
      const stripe = this.scene.add.rectangle(0, cy, 5, ROW_H * 3 + 4, laser.color).setOrigin(0, 0);
      this._contentContainer.add(stripe);

      // Three equation rows
      for (const eq of laser.equations) {
        cy = this._buildEquationRow(eq, laser, cy);
        // thin grey divider between rows of the same laser
        if (eq !== laser.equations[laser.equations.length - 1]) {
          const div = this.scene.add.rectangle(LEFT_PAD + 5, cy, this.w - LEFT_PAD - 5, 1, 0x2a3650).setOrigin(0, 0);
          this._contentContainer.add(div);
          cy += 4;
        }
      }
      cy += 8;
    }

    this._totalContentH = cy;
  }

  _buildEquationRow(eq, laser, startY) {
    const scene = this.scene;
    let cx = LEFT_PAD + 10; // starts after stripe
    const cy = startY + 4;
    const rowEndY = startY + ROW_H + 4;
    this._rowBounds.push({ eq, startY, endY: rowEndY });

    // Label: "y₁=" in serif math font
    const label = scene.add.text(cx, cy + ROW_H / 2, eq.label, {
      fontFamily: 'Georgia, "Times New Roman", serif',
      fontSize: '17px',
      color: '#c0d0f0',
      fontStyle: 'italic',
    }).setOrigin(0, 0.5);
    this._contentContainer.add(label);
    cx += LABEL_W;

    // Build token list from AST
    const tokens = this._flattenAST(eq.root, []);
    cx = this._renderTokens(tokens, eq, laser, cx, cy);

    // Weight / capacity label at far right
    const capColor = eq.wouldExceedCapacity(0) ? '#ff6b6b' : '#4a6080';
    const capText = scene.add.text(this.w - 8, cy + ROW_H / 2,
      `${eq.currentWeight}/${eq.capacity}`, {
        fontFamily: '"Nunito", system-ui, sans-serif',
        fontSize: '12px',
        color: capColor,
        fontStyle: 'bold',
      }).setOrigin(1, 0.5);
    this._contentContainer.add(capText);

    // Error indicator if eq doesn't compile
    if (!eq.compiles({ x: 0, y: 0, t: 0 })) {
      const warn = scene.add.text(cx + 4, cy + ROW_H / 2, '⚠', {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#ff3300',
      }).setOrigin(0, 0.5);
      this._contentContainer.add(warn);
    }

    return startY + ROW_H + 4;
  }

  /**
   * Flatten AST to a list of token descriptors.
   * Each descriptor: { kind, node, path, label, tileId, tileDef }
   */
  _flattenAST(node, path) {
    if (!node || node.kind === 'blank') {
      return [{ kind: 'blank', node, path: [...path] }];
    }
    if (node.kind === 'number') {
      const def = tileRegistry.getById(node.tileId);
      return [{ kind: 'number', node, path: [...path], tileId: node.tileId, tileDef: def }];
    }
    if (node.kind === 'unary') {
      const def = tileRegistry.getById(node.tileId);
      const opLabels = this._unaryLabels(node.op);
      return [
        { kind: 'unary_open',  node, path: [...path], tileId: node.tileId, tileDef: def, label: opLabels.open },
        ...this._flattenAST(node.arg, [...path, 'arg']),
        { kind: 'unary_close', node, path: [...path], tileId: node.tileId, tileDef: def, label: opLabels.close },
      ];
    }
    if (node.kind === 'binary') {
      const def = tileRegistry.getById(node.tileId);
      const opLabel = this._binaryLabel(node.op);
      return [
        ...this._flattenAST(node.left, [...path, 'left']),
        { kind: 'binary_op', node, path: [...path], tileId: node.tileId, tileDef: def, label: opLabel },
        ...this._flattenAST(node.right, [...path, 'right']),
      ];
    }
    return [];
  }

  _unaryLabels(op) {
    switch (op) {
      case 'sin':   return { open: 'sin(', close: ')' };
      case 'paren': return { open: '(',    close: ')' };
      case 'neg':   return { open: '-(', close: ')' };
      case '3sin':  return { open: '3sin(', close: ')' };
      case 'ceil':  return { open: 'ceil(', close: ')' };
      case '2pow':  return { open: '2^(', close: ')' };
      default:      return { open: '?(', close: ')' };
    }
  }

  _binaryLabel(op) {
    return { add:'+', sub:'-', mul:'×', div:'÷', pow:'^' }[op] ?? '?';
  }

  _renderTokens(tokens, eq, laser, startCx, cy) {
    let cx = startCx;
    for (const tok of tokens) {
      cx = this._renderToken(tok, eq, laser, cx, cy);
      cx += TOKEN_GAP;
    }
    return cx;
  }

  _renderToken(tok, eq, laser, cx, cy) {
    const scene = this.scene;
    const colors = TILE_COLORS;

    if (tok.kind === 'blank') {
      const w = 30;
      const g = scene.add.graphics();
      g.fillStyle(0x1a2535, 1);
      g.fillRoundedRect(cx, cy + (ROW_H - TOKEN_H) / 2, w, TOKEN_H, 4);
      g.lineStyle(1.5, 0x2a3a5a, 1);
      g.strokeRoundedRect(cx, cy + (ROW_H - TOKEN_H) / 2, w, TOKEN_H, 4);
      const txt = scene.add.text(cx + w / 2, cy + ROW_H / 2, '_', {
        fontFamily: 'monospace', fontSize: '16px', color: '#2a4070',
      }).setOrigin(0.5, 0.5);

      // Make blank interactive as drop target
      const hitZone = new Phaser.Geom.Rectangle(cx, cy + (ROW_H - TOKEN_H) / 2, w, TOKEN_H);
      const go = scene.add.zone(cx + w / 2, cy + ROW_H / 2, w, TOKEN_H)
        .setInteractive()
        .setOrigin(0.5, 0.5);
      go.setData('dropTarget', { eq, path: tok.path, side: 'blank' });

      this._contentContainer.add([g, txt, go]);
      this._tokenObjects.push({ go, tok, eq, laser });
      return cx + w;
    }

    if (tok.kind === 'unary_open') {
      const label = tok.label;
      const tw = this._textWidth(label) + TOKEN_PAD * 2;
      const bgColor = colors.unary.bg;
      const g = scene.add.graphics();
      g.fillStyle(bgColor, 1);
      g.fillRoundedRect(cx, cy + (ROW_H - TOKEN_H) / 2, tw, TOKEN_H, 6);
      g.lineStyle(1.5, 0x000000, 1);
      g.strokeRoundedRect(cx, cy + (ROW_H - TOKEN_H) / 2, tw, TOKEN_H, 6);
      const txt = scene.add.text(cx + tw / 2, cy + ROW_H / 2, label, {
        fontFamily: 'monospace', fontSize: '14px', color: '#000000',
      }).setOrigin(0.5, 0.5);

      // Draggable: dragging the unary_open token removes the whole unary node
      const go = scene.add.zone(cx + tw / 2, cy + ROW_H / 2, tw, TOKEN_H)
        .setOrigin(0.5, 0.5)
        .setInteractive({ draggable: this.interactive });
      go.setData('equationToken', { eq, path: tok.path, tileId: tok.tileId, kind: 'unary_open' });

      // Left drop zone: wrap whole unary with binary, unary becomes right operand (_ op unary)
      const leftZone = scene.add.zone(cx + tw * 0.25, cy + ROW_H / 2, tw / 2, TOKEN_H)
        .setOrigin(0.5, 0.5).setInteractive();
      leftZone.setData('dropTarget', { eq, path: tok.path, side: 'left' });

      this._setupTokenDrag(go, tok, eq, laser);
      this._contentContainer.add([g, txt, leftZone, go]);
      this._tokenObjects.push({ go, tok, eq, laser });
      this._tokenObjects.push({ go: leftZone, tok, eq, laser });
      return cx + tw;
    }

    if (tok.kind === 'unary_close') {
      const label = tok.label;
      const tw = this._textWidth(label) + TOKEN_PAD;
      const g = scene.add.graphics();
      g.fillStyle(colors.unary.bg, 0.6);
      g.fillRoundedRect(cx, cy + (ROW_H - TOKEN_H) / 2, tw, TOKEN_H, 6);
      g.lineStyle(1, 0x000000, 0.5);
      g.strokeRoundedRect(cx, cy + (ROW_H - TOKEN_H) / 2, tw, TOKEN_H, 6);
      const txt = scene.add.text(cx + tw / 2, cy + ROW_H / 2, label, {
        fontFamily: 'monospace', fontSize: '14px', color: '#94a3b8',
      }).setOrigin(0.5, 0.5);

      // Right drop zone: wrap whole unary with binary, unary becomes left operand (unary op _)
      const rightZone = scene.add.zone(cx + tw * 0.75, cy + ROW_H / 2, tw / 2, TOKEN_H)
        .setOrigin(0.5, 0.5).setInteractive();
      rightZone.setData('dropTarget', { eq, path: tok.path, side: 'right' });

      this._contentContainer.add([g, txt, rightZone]);
      this._tokenObjects.push({ go: rightZone, tok, eq, laser });
      return cx + tw;
    }

    if (tok.kind === 'number') {
      const tileDef = tok.tileDef;
      const label   = tileDef?.label ?? '?';
      const tw      = Math.max(28, this._textWidth(label) + TOKEN_PAD * 2);
      const bgColor = colors.number.bg;

      const g = scene.add.graphics();
      g.fillStyle(bgColor, 1);
      g.fillRoundedRect(cx, cy + (ROW_H - TOKEN_H) / 2, tw, TOKEN_H, 6);
      g.lineStyle(1.5, 0x000000, 1);
      g.strokeRoundedRect(cx, cy + (ROW_H - TOKEN_H) / 2, tw, TOKEN_H, 6);

      const txt = scene.add.text(cx + tw / 2, cy + ROW_H / 2 - 2, label, {
        fontFamily: 'monospace', fontSize: '15px', color: '#000000',
      }).setOrigin(0.5, 0.5);

      // Weight label (bottom right)
      const wt = scene.add.text(cx + tw - 3, cy + (ROW_H - TOKEN_H) / 2 + TOKEN_H - 2,
        String(tileDef?.weight ?? ''), {
          fontFamily: 'monospace', fontSize: '9px', color: '#1a2535',
        }).setOrigin(1, 1);

      // Drag zone for whole token (to remove from eq)
      const go = scene.add.zone(cx + tw / 2, cy + ROW_H / 2, tw, TOKEN_H)
        .setOrigin(0.5, 0.5)
        .setInteractive({ draggable: this.interactive });
      go.setData('equationToken', { eq, path: tok.path, tileId: tok.tileId, kind: 'number' });

      // Left/right sub-zones for binary op insertion
      const leftZone = scene.add.zone(cx + tw * 0.25, cy + ROW_H / 2, tw / 2, TOKEN_H)
        .setOrigin(0.5, 0.5)
        .setInteractive();
      leftZone.setData('dropTarget', { eq, path: tok.path, side: 'left' });

      const rightZone = scene.add.zone(cx + tw * 0.75, cy + ROW_H / 2, tw / 2, TOKEN_H)
        .setOrigin(0.5, 0.5)
        .setInteractive();
      rightZone.setData('dropTarget', { eq, path: tok.path, side: 'right' });

      this._setupTokenDrag(go, tok, eq, laser);
      this._contentContainer.add([g, txt, wt, leftZone, rightZone, go]);
      this._tokenObjects.push({ go, tok, eq, laser });
      // Also register left/right zones as drop targets
      this._tokenObjects.push({ go: leftZone,  tok, eq, laser });
      this._tokenObjects.push({ go: rightZone, tok, eq, laser });
      return cx + tw;
    }

    if (tok.kind === 'binary_op') {
      const tileDef = tok.tileDef;
      const label   = tok.label;
      const tw      = Math.max(24, this._textWidth(label) + TOKEN_PAD * 2);
      const bgColor = colors.binary.bg;

      const g = scene.add.graphics();
      g.fillStyle(bgColor, 1);
      g.fillRoundedRect(cx, cy + (ROW_H - TOKEN_H) / 2, tw, TOKEN_H, 6);
      g.lineStyle(1.5, 0x000000, 1);
      g.strokeRoundedRect(cx, cy + (ROW_H - TOKEN_H) / 2, tw, TOKEN_H, 6);

      const txt = scene.add.text(cx + tw / 2, cy + ROW_H / 2 - 2, label, {
        fontFamily: 'monospace', fontSize: '15px', color: '#ffffff',
      }).setOrigin(0.5, 0.5);

      const go = scene.add.zone(cx + tw / 2, cy + ROW_H / 2, tw, TOKEN_H)
        .setOrigin(0.5, 0.5)
        .setInteractive({ draggable: this.interactive });
      go.setData('equationToken', { eq, path: tok.path, tileId: tok.tileId, kind: 'binary_op' });

      this._setupTokenDrag(go, tok, eq, laser);
      this._contentContainer.add([g, txt, go]);
      this._tokenObjects.push({ go, tok, eq, laser });
      return cx + tw;
    }

    return cx;
  }

  _setupTokenDrag(go, tok, eq, laser) {
    go.on('pointerover', () => {
      this.scene.game.canvas.style.cursor = 'grab';
    });
    go.on('pointerout', () => {
      this.scene.game.canvas.style.cursor = 'default';
    });
    go.on('dragstart', (pointer) => {
      if (!this.interactive) return;
      const tokenData = go.getData('equationToken');
      if (!tokenData) return;
      this.onDragStart({
        tileId:   tokenData.tileId,
        source:   { type: 'equation', eq, path: tokenData.path },
        screenX:  this.x + this._contentContainer.x + go.x,
        screenY:  this.y + this._contentContainer.y + go.y,
      });
    });
  }

  _textWidth(str) {
    // Rough estimate: ~9px per char for monospace 14px
    return str.length * 9;
  }

  /**
   * Called by GameScene when a tile is dropped onto the equations panel.
   * @param {number} screenX drop x position
   * @param {number} screenY drop y position
   * @param {string} tileId
   * @param {{ type, eq?, path? }} source
   * @returns {boolean} whether the drop was accepted
   */
  handleDrop(screenX, screenY, tileId, source) {
    if (!this.interactive) return false;

    const lx = screenX - this.x;
    const ly = screenY - this.y - this._contentContainer.y;

    const tileDef = tileRegistry.getById(tileId);

    // Capacity consumables: drop anywhere on the equation row
    if (tileDef?.type === 'consumable' && tileDef?.consumableType === 'capacity') {
      for (const { eq, startY, endY } of this._rowBounds) {
        if (ly >= startY && ly <= endY) {
          eq.increaseCapacity(tileDef.amount);
          this.rebuild();
          return true;
        }
      }
      return false;
    }

    // Other tiles: must hit a specific drop zone
    for (const { go, tok, eq, laser } of this._tokenObjects) {
      const zone = go.getData('dropTarget');
      if (!zone) continue;
      if (lx >= go.x - go.width / 2 && lx <= go.x + go.width / 2 &&
          ly >= go.y - go.height / 2 && ly <= go.y + go.height / 2) {
        return this._attemptDrop(zone, tileId, source);
      }
    }
    return false;
  }

  _attemptDrop(zone, tileId, source) {
    const { eq, path, side } = zone;
    const tileDef = tileRegistry.getById(tileId);
    if (!tileDef) return false;

    // Exclusion check
    const eqKind = eq.kind;
    if (tileDef.exclusions?.includes(eqKind)) return false;

    // Weight check
    const addedWeight = tileDef.weight ?? 0;
    if (eq.wouldExceedCapacity(addedWeight)) {
      // Still highlight but snap back — pulse capacity text
      this._pulseCapacity(eq);
      return false;
    }

    // Perform placement
    if (side === 'blank') {
      // Place number or unary into blank
      if (tileDef.type !== 'number' && tileDef.type !== 'unary') return false;
      const displaced = eq.placeTile(tileDef, path, null);
      if (displaced === null) return false;
    } else if (side === 'left' || side === 'right') {
      // Place binary operator next to existing term
      if (tileDef.type !== 'binary') return false;
      const displaced = eq.placeTile(tileDef, path, side);
      if (displaced === null) return false;
    } else {
      return false;
    }

    // Remove from source (equation or inventory handled by GameScene)
    this.onEquationChange(tileId, source, eq);
    this.rebuild();
    return true;
  }

  _pulseCapacity(eq) {
    // Quick red pulse animation — rebuild handles visual state
    this.scene.tweens.add({
      targets: [],
      duration: 200,
      onComplete: () => this.rebuild(),
    });
  }

  /** Remove tile at path from equation, return tileId back to caller */
  removeTileAt(eq, path) {
    const node = eq._getNode(path);
    if (!node || node.kind === 'blank') return [];

    // Collect all tileIds in subtree
    const ids = [];
    this._collectIds(node, ids);
    eq.setRoot(eq.root); // no-op, just to be sure
    eq._setNode(path, { kind: 'blank' });
    this.rebuild();
    this.onEquationChange(null, null, eq);
    return ids;
  }

  _collectIds(node, out) {
    if (!node || node.kind === 'blank') return;
    if (node.tileId) out.push(node.tileId);
    if (node.arg)   this._collectIds(node.arg,   out);
    if (node.left)  this._collectIds(node.left,  out);
    if (node.right) this._collectIds(node.right, out);
  }

  /** Highlight valid drop zones for a given tile being dragged */
  showHighlights(tileId) {
    this.clearHighlights();
    const tileDef = tileRegistry.getById(tileId);
    if (!tileDef) return;

    // Capacity consumables highlight entire equation rows
    if (tileDef.type === 'consumable' && tileDef.consumableType === 'capacity') {
      for (const { startY, endY } of this._rowBounds) {
        const hl = this.scene.add.rectangle(
          this.w / 2, (startY + endY) / 2,
          this.w - 8, endY - startY,
          0x22c55e, 0.18
        ).setOrigin(0.5, 0.5);
        this._contentContainer.add(hl);
        this._highlights.push(hl);
      }
      return;
    }

    for (const { go, tok, eq, laser } of this._tokenObjects) {
      const zone = go.getData('dropTarget');
      if (!zone) continue;

      let valid = false;
      if (zone.side === 'blank' && (tileDef.type === 'number' || tileDef.type === 'unary')) {
        valid = !tileDef.exclusions?.includes(eq.kind);
      } else if ((zone.side === 'left' || zone.side === 'right') && tileDef.type === 'binary') {
        valid = !tileDef.exclusions?.includes(eq.kind);
      }

      if (valid) {
        const col = TILE_COLORS[tileDef.type]?.bg ?? 0xffffff;
        const hl = this.scene.add.rectangle(go.x, go.y, go.width + 4, go.height + 4, col, 0.4)
          .setOrigin(0.5, 0.5);
        this._contentContainer.add(hl);
        this._highlights.push(hl);
      }
    }
  }

  clearHighlights() {
    for (const h of this._highlights) h.destroy();
    this._highlights = [];
  }

  destroy() {
    this.container.destroy();
    this._maskShape.destroy();
  }
}
