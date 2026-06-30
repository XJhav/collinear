// ============================================================
// FieldRenderer
//
// Renders the pixel-art field: grid/axes, path, enemies,
// castle, and lasers at 320×320 internal resolution scaled up.
//
// All coordinates fed in are in grid units (X_MIN..X_MAX,
// Y_MIN..Y_MAX).  This class converts them to screen pixels.
// ============================================================

import {
  X_MIN, X_MAX, Y_MIN, Y_MAX,
  PATH_HALF_WIDTH,
  LASER_COLORS,
} from '../Constants.js';

// Dark geometric palette (matches title screen)
const COL_BG        = 0x0d1117; // near-black
const COL_GRID      = 0x1e2532; // subtle dark grid
const COL_AXIS      = 0x2a3a5a; // dark-blue axes
const COL_PATH      = 0x374151; // path border
const COL_PATH_FILL = 0x111827; // path interior (dark navy)

export class FieldRenderer {
  /**
   * @param {Phaser.Scene} scene
   * @param {number} screenX  top-left of field on screen
   * @param {number} screenY
   * @param {number} screenSize  width = height of field on screen
   * @param {{x,y}[]} mapPath  grid-unit path
   * @param {LaserManager} laserManager
   * @param {EnemyManager} enemyManager
   * @param {GameState} gameState
   */
  constructor(scene, screenX, screenY, screenSize, mapPath, laserManager, enemyManager, gameState) {
    this.scene        = scene;
    this.screenX      = screenX;
    this.screenY      = screenY;
    this.screenSize   = screenSize;
    this.scale        = 1; // 1:1 — canvas matches screen size exactly
    this.mapPath      = mapPath;
    this.laserManager = laserManager;
    this.enemyManager = enemyManager;
    this.gameState    = gameState;

    // Internal canvas dimensions = actual screen size → no upscaling, no pixel art
    this._fw = Math.round(screenSize);
    this._fh = Math.round(screenSize);
    this._cellPx = this._fw / (X_MAX - X_MIN); // px per grid unit

    // RenderTexture at full screen resolution (scale = 1)
    this._rt = scene.add.renderTexture(screenX, screenY, this._fw, this._fh);
    this._rt.setScale(1);
    this._rt.setOrigin(0, 0);
    this._rt.setDepth(0);

    // Static background (grid + path) — drawn once, or when map changes
    this._bgGraphics = scene.add.graphics();
    this._fgGraphics = scene.add.graphics(); // enemies + lasers

    // Texture filter: linear for smooth geometric rendering
    this._rt.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);

    this._waveTime = 0;
    this._previewTime = 0;

    this._drawBg();
  }

  /** Convert grid coords to field (canvas) coords */
  _g2f(gx, gy) {
    return {
      x: this._fw / 2 + gx * this._cellPx,
      y: this._fh / 2 - gy * this._cellPx,
    };
  }

  /** Draw the static background to the render texture */
  _drawBg() {
    const g = this.scene.make.graphics({ add: false });

    // Background
    g.fillStyle(COL_BG, 1);
    g.fillRect(0, 0, this._fw, this._fh);

    // Grid lines
    for (let gx = X_MIN; gx <= X_MAX; gx++) {
      const { x } = this._g2f(gx, 0);
      g.lineStyle(gx === 0 ? 2 : 1, gx === 0 ? COL_AXIS : COL_GRID, 1);
      g.lineBetween(x, 0, x, this._fh);
    }
    for (let gy = Y_MIN; gy <= Y_MAX; gy++) {
      const { y } = this._g2f(0, gy);
      g.lineStyle(gy === 0 ? 2 : 1, gy === 0 ? COL_AXIS : COL_GRID, 1);
      g.lineBetween(0, y, this._fw, y);
    }

    // Axis labels
    // We'll skip text in the render texture (Phaser RT doesn't handle text easily)
    // Labels are added as overlay Text objects in screen space

    // Path
    this._drawPath(g);

    this._rt.draw(g, 0, 0);
    g.destroy();
  }

  _drawPath(g) {
    if (this.mapPath.length < 2) return;

    const halfPx    = PATH_HALF_WIDTH * this._cellPx;
    const outlinePx = 2;

    // Draw outline (wider) first, then fill on top — outline only shows at edges.
    this._drawThickPath(g, COL_PATH,      halfPx + outlinePx);
    this._drawThickPath(g, COL_PATH_FILL, halfPx);
  }

  /**
   * Draw the path as a series of segment rectangles with circular disc joints.
   * This avoids self-intersection artifacts that occur with miter-join polygons
   * when the path contains tight or diagonal turns.
   */
  _drawThickPath(g, color, halfPx) {
    const pts = this.mapPath.map(p => this._g2f(p.x, p.y));
    g.fillStyle(color, 1);

    // Disc at every waypoint → smooth joints regardless of angle
    for (const p of pts) {
      g.fillCircle(p.x, p.y, halfPx);
    }

    // Filled rectangle for each segment
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b.x - a.x, dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      if (len < 0.001) continue;
      const nx = -dy / len * halfPx;
      const ny =  dx / len * halfPx;
      g.fillPoints([
        { x: a.x + nx, y: a.y + ny },
        { x: b.x + nx, y: b.y + ny },
        { x: b.x - nx, y: b.y - ny },
        { x: a.x - nx, y: a.y - ny },
      ], true);
    }
  }

  // Legacy stub kept so nothing else breaks (unused)
  _drawSegment(g, a, b, width, color, fill = false) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len === 0) return;
    const nx = -dy / len * width / 2, ny = dx / len * width / 2;
    if (fill) {
      g.fillStyle(color, 1);
      g.fillPoints([
        { x: a.x + nx, y: a.y + ny },
        { x: b.x + nx, y: b.y + ny },
        { x: b.x - nx, y: b.y - ny },
        { x: a.x - nx, y: a.y - ny },
      ], true);
    }
  }

  /** Add axis number labels as screen-space overlay text (called once after construction) */
  addAxisLabels() {
    const scene = this.scene;
    const fontSize = Math.round(this._cellPx * 0.13) + 'px';
    for (let gx = X_MIN; gx <= X_MAX; gx++) {
      if (gx === 0) continue;
      const { x } = this._g2f(gx, 0);
      const sx = this.screenX + x;
      const { y: fy } = this._g2f(0, 0);
      const sy = this.screenY + fy + 4;
      scene.add.text(sx, sy, String(gx), {
        fontFamily: 'Nunito, system-ui, sans-serif', fontSize, color: '#2a4070',
      }).setOrigin(0.5, 0).setDepth(1);
    }
    for (let gy = Y_MIN; gy <= Y_MAX; gy++) {
      if (gy === 0) continue;
      const { y } = this._g2f(0, gy);
      const sy = this.screenY + y;
      const { x: fx } = this._g2f(0, 0);
      const sx = this.screenX + fx + 4;
      scene.add.text(sx, sy, String(gy), {
        fontFamily: 'Nunito, system-ui, sans-serif', fontSize, color: '#2a4070',
      }).setOrigin(0, 0.5).setDepth(1);
    }
  }

  /**
   * Called every frame.  Redraws dynamic content (enemies, lasers).
   * @param {number} dt
   * @param {number} waveTime  seconds since wave start (0 if not in wave)
   * @param {boolean} waveActive
   */
  update(dt, waveTime, waveActive) {
    this._waveTime = waveTime;

    // Redraw RT for dynamic content
    // We re-draw bg then overlay dynamic elements each frame
    const g = this.scene.make.graphics({ add: false });

    // Clear and draw bg
    g.fillStyle(COL_BG, 1);
    g.fillRect(0, 0, this._fw, this._fh);

    // Grid
    for (let gx = X_MIN; gx <= X_MAX; gx++) {
      const { x } = this._g2f(gx, 0);
      g.lineStyle(gx === 0 ? 2 : 1, gx === 0 ? COL_AXIS : COL_GRID, 1);
      g.lineBetween(x, 0, x, this._fh);
    }
    for (let gy = Y_MIN; gy <= Y_MAX; gy++) {
      const { y } = this._g2f(0, gy);
      g.lineStyle(gy === 0 ? 2 : 1, gy === 0 ? COL_AXIS : COL_GRID, 1);
      g.lineBetween(0, y, this._fw, y);
    }

    // Path
    this._drawPath(g);

    // Castle
    this._drawCastle(g);

    // Lasers
    this._drawLasers(g, waveTime, waveActive);

    // Enemies
    this._drawEnemies(g);

    this._rt.clear();
    this._rt.draw(g, 0, 0);
    g.destroy();
  }

  _drawCastle(g) {
    const castle = this.mapPath[this.mapPath.length - 1];
    const { x, y } = this._g2f(castle.x, castle.y);
    const r = this._cellPx * 0.28; // radius in canvas pixels

    // Draw castle as a square
    g.fillStyle(0x1d4ed8, 1);
    g.fillRect(x - r, y - r, r * 2, r * 2);
    g.lineStyle(2, 0xffffff, 1);
    g.strokeRect(x - r, y - r, r * 2, r * 2);

    const hpFrac = this.gameState.castleHp / this.gameState.castleMaxHp;
    this._drawHealthBar(g, x, y - r - 8, r * 2, 4, hpFrac);
  }

  _drawEnemies(g) {
    for (const enemy of this.enemyManager.enemies) {
      if (enemy.dead || enemy.reachedEnd) continue;
      const { x, y } = this._g2f(enemy.gridX, enemy.gridY);

      // Scale radius: bosses are bigger
      const isBoss = enemy.type === 'ork_boss' || enemy.type === 'goblin_boss';
      const r = this._cellPx * (isBoss ? 0.17 : 0.11);

      const color = this._enemyColor(enemy.type);

      // Filled circle with white outline
      g.fillStyle(color, 1);
      g.fillCircle(x, y, r);
      g.lineStyle(2, 0xffffff, 1);
      g.strokeCircle(x, y, r);

      // Health bar above
      const barW = r * 2.4;
      this._drawHealthBar(g, x, y - r - 7, barW, 3, enemy.hpFraction);
    }
  }

  _drawHealthBar(g, cx, y, w, h, fraction) {
    g.fillStyle(0x1e2532, 1);
    g.fillRect(cx - w / 2, y, w, h);
    const col = fraction > 0.5 ? 0x44cc44 : fraction > 0.25 ? 0xffcc00 : 0xff3333;
    g.fillStyle(col, 1);
    g.fillRect(cx - w / 2, y, Math.round(w * fraction), h);
  }

  _drawLasers(g, waveTime, waveActive) {
    for (const laser of this.laserManager.lasers) {
      const pts = laser.curvePoints;
      if (!pts || pts.length < 2) continue;

      const flash  = laser.flashAlpha;  // 0..1
      const alpha  = waveActive ? (0.15 + flash * 0.85) : 0.5;
      const color  = laser.color;

      if (waveActive && flash > 0.01) {
        const thick = Math.max(1.5, Math.min(5, 1.5 + flash * 3.5));
        g.lineStyle(thick, color, alpha);
        g.beginPath();
        const first = this._g2f(pts[0].x, pts[0].y);
        g.moveTo(first.x, first.y);
        for (let i = 1; i < pts.length; i++) {
          const p = this._g2f(pts[i].x, pts[i].y);
          g.lineTo(p.x, p.y);
        }
        g.strokePath();
      } else {
        this._drawDashedCurve(g, pts, color, waveTime);
      }
    }
  }

  _drawDashedCurve(g, pts, color, t) {
    g.lineStyle(1.5, color, 0.45);
    const dashLen = 8, gapLen = 5;
    const offset  = (t * 24) % (dashLen + gapLen);
    let dist = offset;
    let drawing = dist < dashLen;

    for (let i = 1; i < pts.length; i++) {
      const a = this._g2f(pts[i - 1].x, pts[i - 1].y);
      const b = this._g2f(pts[i].x, pts[i].y);
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      let segPos = 0;

      while (segPos < segLen) {
        const remaining = drawing ? dashLen - dist : gapLen - dist;
        const step = Math.min(remaining, segLen - segPos);
        const t0 = segPos / segLen;
        const t1 = (segPos + step) / segLen;
        if (drawing) {
          g.lineBetween(
            a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0,
            a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1,
          );
        }
        dist += step;
        segPos += step;
        if (dist >= (drawing ? dashLen : gapLen)) {
          dist = 0;
          drawing = !drawing;
        }
      }
    }
  }

  _enemyColor(type) {
    const map = {
      ork:            0x3b82f6, // blue
      ghost:          0xb0b8c8, // silver
      goblin:         0xa855f7, // purple
      golem:          0x6b7280, // gray
      armored_goblin: 0x64748b, // steel
      healer:         0xec4899, // pink
      wizard:         0x6366f1, // indigo
      ork_boss:       0x22c55e, // bright green
      goblin_boss:    0xef4444, // bright red
    };
    return map[type] ?? 0x94a3b8;
  }

  /** Convert screen coords to grid units */
  screenToGrid(sx, sy) {
    const fx = sx - this.screenX;
    const fy = sy - this.screenY;
    const gx = (fx - this._fw / 2) / this._cellPx;
    const gy = -(fy - this._fh / 2) / this._cellPx;
    return { x: gx, y: gy };
  }

  /** Convert grid to screen coords */
  gridToScreen(gx, gy) {
    const { x: fx, y: fy } = this._g2f(gx, gy);
    return {
      x: this.screenX + fx,
      y: this.screenY + fy,
    };
  }

  /** Screen bounds of the castle (square hitbox) */
  castleScreenBounds() {
    const cp = this.mapPath[this.mapPath.length - 1];
    const { x, y } = this.gridToScreen(cp.x, cp.y);
    const r = this._cellPx * 0.28;
    return new Phaser.Geom.Rectangle(x - r, y - r, r * 2, r * 2);
  }

  destroy() {
    this._rt.destroy();
    this._bgGraphics.destroy();
    this._fgGraphics.destroy();
  }
}
