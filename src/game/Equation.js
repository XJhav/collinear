// ============================================================
// Equation — wraps one equation (y=, x=, d=, or r=)
//
// Stores the AST root, capacity, and provides all mutation
// methods that the drag-drop UI calls.
// ============================================================

import {
  makeBlank, makeNumber, makeUnary, makeBinary,
  isComplete, totalWeight, cloneNode, evaluate,
  nodeToString, collectTileIds,
} from './ExpressionNode.js';
import { EQUATION_START_CAPACITY, MIN_FIRE_RATE } from '../Constants.js';

export class Equation {
  /**
   * @param {'y='|'x='|'d='|'r='} kind
   * @param {number} laserIndex  1-based laser index
   * @param {function} tileById  fn(id) => tile definition
   */
  constructor(kind, laserIndex, tileById) {
    this.kind       = kind;       // 'y=', 'x=', 'd=', 'r='
    this.laserIndex = laserIndex;
    this.tileById   = tileById;
    this.capacity   = EQUATION_START_CAPACITY;
    this.root       = makeBlank();
  }

  // ---- Queries -------------------------------------------------

  get label() {
    const sub = this.laserIndex;
    switch (this.kind) {
      case 'y=': return `y${sub}=`;
      case 'x=': return `x${sub}=`;
      case 'd=': return `d${sub}=`;
      case 'r=': return `r${sub}=`;
    }
  }

  get displayString() {
    return nodeToString(this.root);
  }

  get currentWeight() {
    return totalWeight(this.root, this.tileById);
  }

  get hasBlank() {
    return !isComplete(this.root);
  }

  /** Attempt to evaluate. Returns { ok, value, error } */
  tryEvaluate(ctx = {}) {
    if (this.hasBlank) return { ok: false, error: 'incomplete' };
    try {
      let v = evaluate(this.root, ctx);
      if (!isFinite(v) || isNaN(v)) return { ok: false, error: 'non-finite' };
      return { ok: true, value: v };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  /** Whether all equations compile (no unfilled blank slots) */
  compiles(ctx = {}) {
    return !this.hasBlank;
  }

  /**
   * Evaluate as a fire-rate, clamped to MIN_FIRE_RATE.
   * Returns fires-per-second, or 0 if result is non-finite (div/0 etc.).
   */
  evaluateFireRate(ctx = {}) {
    const res = this.tryEvaluate(ctx);
    if (!res.ok) return res.error === 'incomplete' ? MIN_FIRE_RATE : 0;
    return Math.max(MIN_FIRE_RATE, res.value);
  }

  /**
   * Evaluate as a damage value given enemy position.
   */
  evaluateDamage(ctx = {}) {
    const res = this.tryEvaluate(ctx);
    return res.ok ? Math.max(0, res.value) : 0;
  }

  /**
   * Evaluate as a position function (y=f(x) or x=f(y)).
   * Returns the computed coordinate, or null if incomplete.
   */
  evaluatePosition(inputVal, ctx = {}) {
    const fullCtx = this.kind === 'y='
      ? { ...ctx, x: inputVal }
      : { ...ctx, y: inputVal };
    const res = this.tryEvaluate(fullCtx);
    return res.ok ? res.value : null;
  }

  // ---- Mutations (called by drag-drop UI) ----------------------

  /**
   * Place a tile at a given path in the AST.
   * path is an array like ['left', 'arg'] pointing to a sub-node.
   * Returns list of tileIds displaced (so they can go back to inventory).
   */
  placeTile(tileDef, path, side = null) {
    const displaced = [];
    const parent = this._getParent(path);
    const key    = path.length === 0 ? null : path[path.length - 1];
    const current = path.length === 0 ? this.root : this._getNode(path);

    let newNode;
    if (tileDef.type === 'number') {
      newNode = makeNumber(tileDef.id, tileDef.value ?? 0, tileDef.valueType ?? null);
      // If placing into a blank, just replace it
      if (current.kind !== 'blank') {
        // Can't place number on top of existing tile — invalid
        return null;
      }
    } else if (tileDef.type === 'unary') {
      newNode = makeUnary(tileDef.id, tileDef.op);
      if (current.kind !== 'blank') return null;
    } else if (tileDef.type === 'binary') {
      // side: 'left' or 'right' — which side of current becomes the blank
      if (!side) return null;
      if (side === 'right') {
        newNode = makeBinary(tileDef.id, tileDef.op, cloneNode(current), makeBlank());
      } else {
        newNode = makeBinary(tileDef.id, tileDef.op, makeBlank(), cloneNode(current));
      }
      if (current.kind !== 'blank') {
        // The current node moves into the binary's kept side; nothing displaced
      }
    } else {
      return null;
    }

    this._setNode(path, newNode);
    return displaced;
  }

  /**
   * Remove the tile at path and replace with a blank.
   * Returns the tileId of the removed tile.
   */
  removeTile(path) {
    const node = this._getNode(path);
    if (!node || node.kind === 'blank') return null;
    const tileId = node.tileId;
    this._setNode(path, makeBlank());
    return tileId;
  }

  /**
   * Directly set the root (used for initialization).
   */
  setRoot(node) {
    this.root = node;
  }

  increaseCapacity(amount) {
    this.capacity += amount;
  }

  wouldExceedCapacity(additionalWeight) {
    return this.currentWeight + additionalWeight > this.capacity;
  }

  // ---- Traversal helpers ---------------------------------------

  _getNode(path) {
    let node = this.root;
    for (const key of path) {
      if (!node) return null;
      node = node[key];
    }
    return node;
  }

  _getParent(path) {
    if (path.length === 0) return null;
    return this._getNode(path.slice(0, -1));
  }

  _setNode(path, newNode) {
    if (path.length === 0) {
      this.root = newNode;
      return;
    }
    const parent = this._getNode(path.slice(0, -1));
    const key = path[path.length - 1];
    parent[key] = newNode;
  }

  /** Collect all nodes with their paths as flat list (for UI hit-testing) */
  allNodes() {
    return _collect(this.root, []);
  }

  /** Collect all tileIds (to validate tiles in inventory) */
  allTileIds() {
    return collectTileIds(this.root);
  }
}

function _collect(node, path) {
  if (!node) return [];
  const result = [{ node, path: [...path] }];
  if (node.kind === 'unary')  result.push(..._collect(node.arg,   [...path, 'arg']));
  if (node.kind === 'binary') {
    result.push(..._collect(node.left,  [...path, 'left']));
    result.push(..._collect(node.right, [...path, 'right']));
  }
  return result;
}
