// ============================================================
// TileSelectionUI
//
// Post-wave tile selection with slot-machine animation.
// Falls in from top, shuffles, then reveals one by one.
// ============================================================

import { tileRegistry } from '../game/TileRegistry.js';
import { TILES_TO_CHOOSE_FROM } from '../Constants.js';
import { TILE_COLORS, RARITY_GLOW } from './TileColors.js';

const CARD_W = 110;
const CARD_H = 130;
const CARD_GAP = 20;

export class TileSelectionUI {
  /**
   * @param {Phaser.Scene} scene
   * @param {number} cx  center x for the row of cards
   * @param {number} cy  center y for the cards when settled
   * @param {function} onPick  cb(tileDef) when player selects a tile
   * @param {function} onReroll  cb(sacrificeTileId) → returns new tileDefs[]
   */
  constructor(scene, cx, cy, onPick, onReroll) {
    this.scene   = scene;
    this.cx      = cx;
    this.cy      = cy;
    this.onPick  = onPick;
    this.onReroll = onReroll;

    this._cards       = [];
    this._tileDefs    = [];
    this._revealed    = 0;
    this._settled     = false;
    this._sacrificeZone = null;
    this._container   = scene.add.container(0, 0).setDepth(200);
  }

  /**
   * Show the tile selection UI with the given tile choices.
   * @param {object[]} tileDefs  array of tile definitions to offer
   */
  show(tileDefs) {
    this._tileDefs = tileDefs;
    this._settled  = false;
    this._revealed = 0;
    this._buildCards();
    this._buildSacrificeZone();
    this._startAnimation();
  }

  hide() {
    // Fall-off animation (back in ease)
    for (let i = 0; i < this._cards.length; i++) {
      const card = this._cards[i];
      this.scene.tweens.add({
        targets: card.con,
        y: this.scene.scale.height + CARD_H,
        duration: 400,
        ease: 'Back.In',
        delay: i * 60,
        onComplete: () => { if (i === this._cards.length - 1) this._cleanup(); },
      });
    }
    if (this._sacrificeZone) {
      this.scene.tweens.add({
        targets: this._sacrificeZone.con,
        alpha: 0,
        duration: 300,
      });
    }
  }

  _buildCards() {
    const total = this._tileDefs.length;
    const totalW = total * CARD_W + (total - 1) * CARD_GAP;
    const startX = this.cx - totalW / 2 + CARD_W / 2;

    for (let i = 0; i < total; i++) {
      const x = startX + i * (CARD_W + CARD_GAP);
      const card = this._buildCard(x, -CARD_H, this._tileDefs[i], i);
      this._cards.push(card);
    }
  }

  _buildCard(x, y, finalTileDef, idx) {
    const scene = this.scene;
    const con   = scene.add.container(x, y);
    this._container.add(con);

    // Card background
    const bg = scene.add.graphics();
    bg.fillStyle(0x999999, 1);
    bg.fillRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 12);
    bg.lineStyle(3, 0x333333, 1);
    bg.strokeRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 12);
    con.add(bg);

    // Tile icon placeholder text (shuffling)
    const tileTxt = scene.add.text(0, -8, '?', {
      fontFamily: 'Georgia, serif',
      fontSize: '28px',
      color: '#ffffff',
      fontStyle: 'bold',
    }).setOrigin(0.5, 0.5);
    con.add(tileTxt);

    // Rarity text (hidden until revealed)
    const rarityTxt = scene.add.text(0, CARD_H / 2 - 18, '', {
      fontFamily: 'monospace',
      fontSize: '11px',
      color: '#ffffff',
    }).setOrigin(0.5, 0.5).setAlpha(0);
    con.add(rarityTxt);

    const card = { con, bg, tileTxt, rarityTxt, finalTileDef, idx, revealed: false, shuffleTimer: null };

    // Start shuffling display
    this._startShuffle(card);

    return card;
  }

  _startShuffle(card) {
    card.shuffleTimer = this.scene.time.addEvent({
      delay: 250,
      loop: true,
      callback: () => {
        if (card.revealed) return;
        const rand = tileRegistry.pickOneRandom();
        card.tileTxt.setText(rand.displayLabel ?? rand.label);
      },
    });
  }

  _stopShuffle(card) {
    if (card.shuffleTimer) { card.shuffleTimer.remove(); card.shuffleTimer = null; }
  }

  _startAnimation() {
    // Fall in
    for (let i = 0; i < this._cards.length; i++) {
      const card = this._cards[i];
      this.scene.tweens.add({
        targets: card.con,
        y: this.cy,
        duration: 600,
        ease: 'Back.Out',
        delay: i * 80,
        onComplete: () => {
          if (i === this._cards.length - 1) {
            // Reveal one by one from left to right
            this._revealNext();
          }
        },
      });
    }
  }

  _revealNext() {
    if (this._revealed >= this._cards.length) {
      this._settled = true;
      this._makeClickable();
      return;
    }

    const card = this._cards[this._revealed];
    this._revealed++;

    this.scene.time.delayedCall(500, () => {
      this._revealCard(card);
      this._revealNext();
    });
  }

  _revealCard(card) {
    this._stopShuffle(card);
    card.revealed = true;
    const def = card.finalTileDef;
    const colors = TILE_COLORS;
    const bgColor = colors[def.type]?.bg ?? 0xffffff;

    // Animate bg color change
    this.scene.tweens.add({
      targets: { t: 0 },
      t: 1,
      duration: 200,
      onUpdate: (tween, target) => {
        const t = target.t;
        const r = Math.round(Phaser.Display.Color.Interpolate.ColorWithColor(
          Phaser.Display.Color.IntegerToColor(0x999999),
          Phaser.Display.Color.IntegerToColor(bgColor), 100, t * 100
        ).r);
        // Just rebuild bg with final color on complete
      },
      onComplete: () => {
        card.bg.clear();
        card.bg.fillStyle(bgColor, 1);
        card.bg.fillRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 12);
        card.bg.lineStyle(3, 0x000000, 1);
        card.bg.strokeRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 12);

        const glowColor = RARITY_GLOW[def.rarity];
        if (glowColor) {
          card.bg.lineStyle(4, glowColor, 0.8);
          card.bg.strokeRoundedRect(-CARD_W / 2 - 2, -CARD_H / 2 - 2, CARD_W + 4, CARD_H + 4, 14);
        }

        const textColor = '#' + (colors[def.type]?.text ?? 0).toString(16).padStart(6, '0');
        const label = def.displayLabel ?? def.label;
        card.tileTxt.setText(label);
        card.tileTxt.setColor(textColor);
        card.tileTxt.setFontSize(label.length > 4 ? '18px' : '26px');

        card.rarityTxt.setText(def.rarity.toUpperCase());
        card.rarityTxt.setColor(RARITY_GLOW[def.rarity] ? '#' + RARITY_GLOW[def.rarity].toString(16).padStart(6,'0') : '#aaaaaa');
        this.scene.tweens.add({ targets: card.rarityTxt, alpha: 1, duration: 200 });
      },
    });
  }

  _makeClickable() {
    for (const card of this._cards) {
      card.con.setInteractive(new Phaser.Geom.Rectangle(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H), Phaser.Geom.Rectangle.Contains);
      card.con.on('pointerover', () => {
        card.bg.clear();
        card.bg.fillStyle(TILE_COLORS[card.finalTileDef.type]?.bg ?? 0xffffff, 1);
        card.bg.fillRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 12);
        card.bg.fillStyle(0xffffff, 0.25);
        card.bg.fillRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 12);
        card.bg.lineStyle(3, 0x000000, 1);
        card.bg.strokeRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 12);
        this.scene.game.canvas.style.cursor = 'pointer';
      });
      card.con.on('pointerout', () => {
        this.scene.game.canvas.style.cursor = 'default';
      });
      card.con.on('pointerdown', () => {
        if (!this._settled) return;
        this.onPick(card.finalTileDef);
        this.hide();
      });
    }
  }

  _buildSacrificeZone() {
    const scene = this.scene;
    const zy    = this.cy + CARD_H / 2 + 50;
    const con   = scene.add.container(this.cx, zy);
    this._container.add(con);

    const bg = scene.add.graphics();
    bg.fillStyle(0xeeeeee, 0.9);
    bg.fillRoundedRect(-160, -25, 320, 50, 8);
    bg.lineStyle(2, 0x555555, 1);
    bg.strokeRoundedRect(-160, -25, 320, 50, 8);
    con.add(bg);

    const txt = scene.add.text(-90, 0, 'Sacrifice to Reroll:', {
      fontFamily: '"Comic Sans MS", cursive, sans-serif',
      fontSize: '15px',
      color: '#333333',
    }).setOrigin(0, 0.5);
    con.add(txt);

    // Empty square drop target
    const sq = scene.add.graphics();
    sq.lineStyle(2, 0x888888, 1);
    sq.strokeRect(70, -18, 36, 36);
    sq.lineStyle(1, 0x888888, 0.5);
    // Dashes
    for (let i = 0; i < 36; i += 6) {
      if (i % 12 < 6) {
        sq.fillStyle(0x888888, 0.5);
        sq.fillRect(70 + i, -18, 4, 1);
      }
    }
    con.add(sq);

    const sqZone = scene.add.zone(88, 0, 36, 36).setInteractive().setOrigin(0.5, 0.5);
    con.add(sqZone);
    sqZone.setData('sacrificeZone', true);

    this._sacrificeZone = { con, sqZone };
  }

  /** Called by GameScene when a tile is dropped on the sacrifice zone */
  reroll(sacrificeTileId) {
    if (!this._settled) return;
    this._settled = false;
    this._revealed = 0;

    const newDefs = this.onReroll(sacrificeTileId);
    this._tileDefs = newDefs;

    // Reset cards
    for (const card of this._cards) {
      this._stopShuffle(card);
      card.revealed = false;
      card.finalTileDef = newDefs[card.idx];
      card.tileTxt.setText('?');
      card.bg.clear();
      card.bg.fillStyle(0x999999, 1);
      card.bg.fillRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 12);
      card.bg.lineStyle(3, 0x333333, 1);
      card.bg.strokeRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 12);
      card.rarityTxt.setAlpha(0);
      card.con.disableInteractive();
      this._startShuffle(card);
    }

    // Re-reveal
    this.scene.time.delayedCall(300, () => this._revealNext());
  }

  _cleanup() {
    this._container.removeAll(true);
    this._cards = [];
    this._sacrificeZone = null;
  }

  get sacrificeZone() {
    return this._sacrificeZone?.sqZone ?? null;
  }

  destroy() {
    this._cleanup();
    this._container.destroy();
  }
}
