// ============================================================
// Expression AST node types
//
// An equation's right-hand side is represented as a tree of
// ExpressionNodes.  The tree is built interactively as the
// player drags tiles in/out.
//
// Node shapes:
//   { kind: 'blank' }
//   { kind: 'number', tileId, value }         — literal or variable
//   { kind: 'unary',  tileId, op, arg: node } — unary operator
//   { kind: 'binary', tileId, op, left: node, right: node }
//
// Each node also stores the tileId of the tile placed there so
// the tile can be returned to inventory when removed.
// ============================================================

export function makeBlank() {
  return { kind: 'blank' };
}

export function makeNumber(tileId, value, valueType = null) {
  return { kind: 'number', tileId, value, valueType };
}

export function makeUnary(tileId, op, arg = null) {
  return { kind: 'unary', tileId, op, arg: arg ?? makeBlank() };
}

export function makeBinary(tileId, op, left = null, right = null) {
  return {
    kind: 'binary',
    tileId,
    op,
    left: left ?? makeBlank(),
    right: right ?? makeBlank(),
  };
}

/** Deep-clone a node tree */
export function cloneNode(node) {
  if (!node) return makeBlank();
  switch (node.kind) {
    case 'blank':  return makeBlank();
    case 'number': return { ...node };
    case 'unary':  return { ...node, arg: cloneNode(node.arg) };
    case 'binary': return { ...node, left: cloneNode(node.left), right: cloneNode(node.right) };
  }
}

/** Return true when the tree has no blanks */
export function isComplete(node) {
  if (!node || node.kind === 'blank') return false;
  if (node.kind === 'number') return true;
  if (node.kind === 'unary')  return isComplete(node.arg);
  if (node.kind === 'binary') return isComplete(node.left) && isComplete(node.right);
  return false;
}

/** Sum of all tile weights in the tree */
export function totalWeight(node, tileById) {
  if (!node || node.kind === 'blank') return 0;
  if (node.kind === 'number') {
    return tileById(node.tileId)?.weight ?? 0;
  }
  if (node.kind === 'unary') {
    return (tileById(node.tileId)?.weight ?? 0) + totalWeight(node.arg, tileById);
  }
  if (node.kind === 'binary') {
    return (tileById(node.tileId)?.weight ?? 0)
      + totalWeight(node.left, tileById)
      + totalWeight(node.right, tileById);
  }
  return 0;
}

/**
 * Collect all tile IDs contained in a node tree.
 * Returns an array of { tileId, path } objects.
 */
export function collectTileIds(node, path = []) {
  if (!node || node.kind === 'blank') return [];
  const result = [];
  if (node.tileId) result.push({ tileId: node.tileId, path });
  if (node.kind === 'unary')  result.push(...collectTileIds(node.arg,   [...path, 'arg']));
  if (node.kind === 'binary') {
    result.push(...collectTileIds(node.left,  [...path, 'left']));
    result.push(...collectTileIds(node.right, [...path, 'right']));
  }
  return result;
}

/**
 * Evaluate a node given context { x, y, t }.
 * Returns a number, or throws on blank/invalid.
 */
export function evaluate(node, ctx = {}) {
  if (!node || node.kind === 'blank') throw new Error('blank');

  if (node.kind === 'number') {
    switch (node.valueType) {
      case 'x':     return ctx.x ?? 0;
      case 'y':     return ctx.y ?? 0;
      case 'tmod3': return (ctx.t ?? 0) % 3;
      case 'tdiv5': return (ctx.t ?? 0) / 5;
      default:      return node.value;
    }
  }

  if (node.kind === 'unary') {
    const a = evaluate(node.arg, ctx);
    switch (node.op) {
      case 'sin':  return Math.sin(a);
      case 'paren': return a;
      case 'neg':  return -a;
      case '3sin': return 3 * Math.sin(a);
      case 'ceil': return Math.ceil(a);
      case '2pow': return Math.pow(2, a);
      default: throw new Error(`Unknown unary op: ${node.op}`);
    }
  }

  if (node.kind === 'binary') {
    // PEMDAS: evaluation order is handled by AST structure,
    // which is built respecting precedence in the expression builder.
    const l = evaluate(node.left,  ctx);
    const r = evaluate(node.right, ctx);
    switch (node.op) {
      case 'add': return l + r;
      case 'sub': return l - r;
      case 'mul': return l * r;
      case 'div':
        if (r === 0) throw new Error('division by zero');
        return l / r;
      case 'pow': return Math.pow(l, r);
      default: throw new Error(`Unknown binary op: ${node.op}`);
    }
  }

  throw new Error('Unknown node kind');
}

/**
 * Produce the human-readable string for display (Desmos-style).
 */
export function nodeToString(node) {
  if (!node || node.kind === 'blank') return '_';
  if (node.kind === 'number') {
    switch (node.valueType) {
      case 'x':     return 'x';
      case 'y':     return 'y';
      case 'tmod3': return '(t%3)';
      case 'tdiv5': return '(t/5)';
      default:      return String(node.value);
    }
  }
  if (node.kind === 'unary') {
    const inner = nodeToString(node.arg);
    switch (node.op) {
      case 'sin':  return `sin(${inner})`;
      case 'paren': return `(${inner})`;
      case 'neg':  return `-(${inner})`;
      case '3sin': return `3sin(${inner})`;
      case 'ceil': return `ceil(${inner})`;
      case '2pow': return `2^(${inner})`;
      default: return `?(${inner})`;
    }
  }
  if (node.kind === 'binary') {
    const l = nodeToString(node.left);
    const r = nodeToString(node.right);
    const opStr = { add:'+', sub:'-', mul:'*', div:'/', pow:'^' }[node.op] ?? '?';
    return `${l}${opStr}${r}`;
  }
  return '?';
}

/**
 * Binary operator precedence (higher = binds tighter).
 * Used when inserting binary operators to build correct AST order.
 */
export const BINARY_PRECEDENCE = {
  add: 1,
  sub: 1,
  mul: 2,
  div: 2,
  pow: 3,
};
