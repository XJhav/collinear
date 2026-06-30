// ============================================================
// DragDrop — global drag-and-drop manager for tiles.
//
// One tile can be dragged at a time.  Registers drop zones and
// dispatches callbacks.
// ============================================================

export class DragDrop {
  constructor(scene) {
    this.scene      = scene;
    this.dragging   = null; // { tileId, source, visual, startX, startY }
    this._zones     = [];   // { hitArea: Phaser.Geom, onDrop, onHover, onLeave }
    this._hovered   = null;

    // Global pointer up handler
    scene.input.on('pointerup', this._onPointerUp, this);
    scene.input.on('pointermove', this._onPointerMove, this);
  }

  /**
   * Register a drop zone.
   * @param {object} zone { hitArea, onDrop(tileId, source), onHover, onLeave }
   * @returns {function} unregister function
   */
  addZone(zone) {
    this._zones.push(zone);
    return () => {
      const i = this._zones.indexOf(zone);
      if (i !== -1) this._zones.splice(i, 1);
    };
  }

  /**
   * Begin a drag operation.
   * @param {string} tileId
   * @param {object} source  { type: 'inventory'|'equation', ... }
   * @param {Phaser.GameObjects.Container} visual
   * @param {number} x pointer x
   * @param {number} y pointer y
   */
  beginDrag(tileId, source, visual, x, y) {
    this.dragging = { tileId, source, visual, startX: x, startY: y };
    if (visual) {
      visual.setDepth(1000);
      scene.children.bringToTop(visual);
    }
  }

  /**
   * Move the drag ghost to pointer position.
   */
  moveDrag(x, y) {
    if (!this.dragging || !this.dragging.visual) return;
    this.dragging.visual.setPosition(x, y);
  }

  _onPointerMove(pointer) {
    if (!this.dragging) return;
    this.moveDrag(pointer.x, pointer.y);

    // Check hover
    const zone = this._zoneAt(pointer.x, pointer.y);
    if (zone !== this._hovered) {
      if (this._hovered?.onLeave) this._hovered.onLeave();
      this._hovered = zone;
      if (zone?.onHover) zone.onHover(this.dragging.tileId);
    }
  }

  _onPointerUp(pointer) {
    if (!this.dragging) return;

    const zone = this._zoneAt(pointer.x, pointer.y);
    if (zone && zone.onDrop) {
      const accepted = zone.onDrop(this.dragging.tileId, this.dragging.source, pointer.x, pointer.y);
      if (!accepted) this._snapBack();
    } else {
      this._snapBack();
    }

    if (this._hovered?.onLeave) this._hovered.onLeave();
    this._hovered = null;
    this.dragging = null;
  }

  _snapBack() {
    // The visual snaps back — source is responsible for restoring position
    if (this.dragging?.source?.onSnapBack) {
      this.dragging.source.onSnapBack();
    }
  }

  _zoneAt(x, y) {
    for (let i = this._zones.length - 1; i >= 0; i--) {
      const z = this._zones[i];
      if (z.hitArea && Phaser.Geom.Rectangle.Contains(z.hitArea, x, y)) {
        return z;
      }
    }
    return null;
  }

  destroy() {
    this.scene.input.off('pointerup', this._onPointerUp, this);
    this.scene.input.off('pointermove', this._onPointerMove, this);
  }
}
