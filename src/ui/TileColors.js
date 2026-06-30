// ============================================================
// Tile color scheme by type
// ============================================================

export const TILE_COLORS = {
  number:   { bg: 0x3dabff, text: 0x000000 },
  binary:   { bg: 0xff3d51, text: 0xffffff },
  unary:    { bg: 0xbcff47, text: 0x000000 },
  consumable:{ bg: 0xffdd00, text: 0x000000 },
  blank:    { bg: 0x333333, text: 0x888888 },
};

export const RARITY_GLOW = {
  common:    null,
  uncommon:  0x00ffcc,
  rare:      0xff9900,
  legendary: 0xff44ff,
};

export const RARITY_LABEL_COLOR = {
  common:    '#aaaaaa',
  uncommon:  '#00ffcc',
  rare:      '#ff9900',
  legendary: '#ff44ff',
};
