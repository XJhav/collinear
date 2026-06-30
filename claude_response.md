# Calculus I, but with Lasers — Developer Reference

---

## Architecture

### Technology Stack

- **Phaser 3** (v3.88+) — game framework (Canvas/WebGL renderer)
- **Vite** — build tool / dev server (`npm run dev`, `npm run build`)
- **Vanilla JS (ESM)** — no TypeScript, no additional frameworks

### File Structure

```
/src
  main.js                    Entry point; Phaser game config + scene list
  Constants.js               ALL tunable numbers in one place

  /scenes
    PreloadScene.js          Loads audio assets, then starts MainMenuScene
    MainMenuScene.js         Title screen with Start Course / Settings
    MapSelectScene.js        Easy / Normal / Hard path selection
    GameScene.js             Main gameplay — orchestrates all systems
    WinScene.js              Victory screen with stats
    LoseScene.js             Defeat screen with stats

  /game
    ExpressionNode.js        AST node types + evaluate() + nodeToString()
    Equation.js              One equation (y=, d=, r=); owns AST, capacity
    Laser.js                 Three equations + firing state per laser
    LaserManager.js          Manages all lasers; fires them each frame
    Enemy.js                 One enemy instance; path traversal
    EnemyManager.js          Spawning, AI (healer, wizard, boss), update loop
    WaveManager.js           Wave index, wave data lookup, laser-unlock logic
    GameState.js             Castle HP, inventory, stats, volume settings
    TileRegistry.js          Loads tiles.json; lookup by ID; random selection

  /ui
    TileColors.js            Hex colors and rarity glows by tile type
    EquationsWindow.js       Equation editor panel (top-right)
    InventoryWindow.js       Tile inventory grid panel (bottom-right)
    TileSelectionUI.js       Post-wave tile picker with slot-machine animation
    FieldRenderer.js         Pixel-art 320×320 field via RenderTexture
    HUD.js                   Start Wave button, wave counter, warning icon
    PauseMenu.js             Pause overlay with settings (volume slider)

  /data
    tiles.json               All tile definitions (see Gameplay Extension)
    enemies.json             All enemy definitions
    maps.json                Path waypoints for easy/normal/hard
    waves.json               25 wave definitions with enemy lists

/public
  /assets
    /audio                   WAV audio files (see Audio Creation section)
    /images                  PNG/SVG image assets (see Art Creation section)

index.html                   Single-page HTML shell
vite.config.js               Vite config (base './', port 3000)
```

---

### Expression System

The equation editor is the most complex system. Here is how it works end-to-end.

#### AST Nodes (`src/game/ExpressionNode.js`)

Every equation's right-hand side is an **abstract syntax tree (AST)**. There are four node kinds:

| Kind | Fields | Example |
|------|--------|---------|
| `blank` | — | `_` (unfilled slot) |
| `number` | `tileId, value, valueType?` | `2`, `x`, `(t%3)` |
| `unary` | `tileId, op, arg: node` | `sin(node)` |
| `binary` | `tileId, op, left: node, right: node` | `node + node` |

Key functions exported from `ExpressionNode.js`:
- `makeBlank()`, `makeNumber(...)`, `makeUnary(...)`, `makeBinary(...)`
- `evaluate(node, ctx)` — evaluates the tree given `{ x, y, t }`, throws on blank/error
- `nodeToString(node)` — returns Desmos-style string like `"sin(2+x)"`
- `isComplete(node)` — true when no blanks remain
- `totalWeight(node, tileById)` — sum of all tile weights in tree
- `BINARY_PRECEDENCE` — operator precedence map for display ordering

#### Equation Class (`src/game/Equation.js`)

Wraps one AST root with:
- `kind` (`'y='`, `'x='`, `'d='`, `'r='`) and `laserIndex`
- `capacity` — max total weight; starts at `EQUATION_START_CAPACITY` (5)
- `placeTile(tileDef, path, side)` — inserts a tile at a given AST path
  - `side = 'blank'` for number/unary into a blank
  - `side = 'left'` or `'right'` for binary operator next to an existing term
- `removeTile(path)` — replaces a node with blank, returns displaced `tileId`
- `tryEvaluate(ctx)` — returns `{ ok, value, error }`
- `allNodes()` — flat list of `{ node, path }` for UI hit-testing
- `_getNode(path)`, `_setNode(path, node)` — internal path traversal

An **equation path** is an array of string keys into the AST, e.g. `['left', 'arg']` means `root.left.arg`. The root itself has path `[]`.

#### EquationsWindow (`src/ui/EquationsWindow.js`)

Renders each equation as an inline token row using `_flattenAST()`, which converts the AST to a flat list of **token descriptors**:

| Token kind | What renders | Draggable? | Drop zone? |
|---|---|---|---|
| `blank` | dashed box `_` | no | yes (accepts number/unary) |
| `number` | colored box with value | yes (to remove) | left/right halves (accept binary) |
| `unary_open` | `sin(` box | yes (removes whole unary) | — |
| `unary_close` | `)` box | no | — |
| `binary_op` | `+` box | yes (removes whole binary subtree) | — |

When a tile is dragged over the equations panel, `showHighlights(tileId)` tints valid drop zones. When dropped, `handleDrop(screenX, screenY, tileId, source)` finds the drop zone, validates exclusions and capacity, then calls `eq.placeTile(...)`.

Drop coordinate system:
- Zones are positioned relative to `_contentContainer` (which scrolls)
- `handleDrop` converts screen coords: `lx = screenX - this.x`, `ly = screenY - this.y - _contentContainer.y`

---

### Laser System

Each **Laser** owns three Equation objects (`posEq`, `dmgEq`, `rateEq`).

**Lasers alternate between `y=` and `x=`** position functions:
- Laser 1: `y=` (y as a function of x; sweeps left to right)
- Laser 2: `x=` (x as a function of y; sweeps bottom to top)
- Laser 3: `y=`, etc.

**Firing sequence** (per frame, during a wave):
1. `_fireTimer` counts down
2. On zero: `_fire(enemies)` is called
   - Samples the curve at `LASER_SAMPLE_COUNT` points
   - Walks points left→right (or bottom→top for `x=`)
   - For each point, checks every living enemy within `LASER_HIT_RADIUS` grid units
   - On first non-pierce hit: records hit point, stops curve there
   - Ghost enemies (pierce) are hit and skipped; laser continues
3. Damage is computed via `dmgEq.evaluateDamage({ x: enemy.gridX, y: enemy.gridY, t })`
4. Flash animation: `_flashTimer` starts at 1.0, decays to 0 each interval

**Between shots** (and between waves): laser renders as an animated dashed line at 0.5 opacity.

---

### Enemy System

Each **Enemy** (`src/game/Enemy.js`) lerps along the map path using `advance(dt)`:
- Tracks `pathIdx` (next waypoint) and current `gridX`, `gridY`
- `facingRight` flips the sprite based on last horizontal movement direction
- `progress` property used to sort enemies by how far they've traveled

**Special abilities** are implemented in `EnemyManager.update()`:

| Enemy | Ability | Implementation |
|---|---|---|
| Ghost | Pierce | `isPierce = true`; laser skips on hit |
| Healer | Heal aura | Each frame: heal all enemies within `healRadius` by `healPerSecond * dt` |
| Wizard | Speed boost | Each frame: find nearest non-wizard enemy, set `speedMult = 2`; reset all boosts first |
| Ork Boss | Spawn ork | `_spawnTimer` increments each frame; spawns ork at boss position every 3s |
| Armored Goblin | Death spawn | `onEnemyDie` callback spawns goblin at death position |

---

### UI Layout

On a typical landscape screen (e.g., 1920×1080):

```
┌──────────────────────────────┬───────────────┐
│                              │  Equations    │
│         Field (square)       │  (top-right)  │
│         1080×1080            ├───────────────┤
│                              │  Inventory    │
│                              │  (bot-right)  │
└──────────────────────────────┴───────────────┘
```

Sizes computed in `GameScene.create()`:
- `fieldSize = scale.height`
- `panelX = fieldSize`, `panelW = scale.width - fieldSize`
- `eqH = fieldSize / 2`, `invH = fieldSize / 2`

The field renders at **320×320 pixels** internally via a `RenderTexture`, scaled up to `fieldSize × fieldSize` on screen with nearest-neighbor filtering (`pixelArt: true` in Phaser config).

---

### Drag-Drop Flow

1. User `pointerdown` + drag on a tile (in inventory or equation token zone)
2. `_onTileDragStart(dragInfo)` in GameScene:
   - Creates a ghost container at cursor position
   - Calls `_eqWin.showHighlights(tileId)` to tint valid drop zones
3. `pointermove`: ghost follows cursor
4. `pointerup` → `_handleDrop(px, py)`:
   - Check castle bounds (castle HP consumable)
   - Check sacrifice zone (reroll)
   - Check equation panel bounds → `_eqWin.handleDrop()`
   - Check inventory panel bounds → remove from equation
   - Otherwise: snap back (ghost destroyed, no state change)
5. After any accepted drop, source is cleaned up:
   - Inventory source: `state.removeFromInventory(tileId)`
   - Equation source: `_eqWin.removeTileAt(eq, path)` (children returned to inventory, placed tile excluded)

---

## Gameplay Extension

### Tiles

Tile data lives in `src/data/tiles.json`. Each entry:

```json
{
  "id":          "unique_string",
  "label":       "display text on tile",
  "displayLabel": "optional alternative display (e.g. for consumables)",
  "type":        "number" | "unary" | "binary" | "consumable",
  "rarity":      "common" | "uncommon" | "rare" | "legendary",
  "weight":      0,
  "exclusions":  ["y=", "x=", "r="],
  "value":       42,
  "valueType":   null,
  "op":          "add",
  "consumableType": "capacity" | "castleHp",
  "amount":      2
}
```

**Fields by type:**

- `number`: requires `value` (literal number) OR `valueType` (`"x"`, `"y"`, `"tmod3"`, `"tdiv5"`). Evaluates via `ExpressionNode.evaluate()`.
- `unary`: requires `op` string. Add a new op by:
  1. Add the JSON entry
  2. Handle the `op` in `ExpressionNode.evaluate()` (the `'unary'` case)
  3. Handle the `op` in `ExpressionNode.nodeToString()` and `EquationsWindow._unaryLabels()`
- `binary`: requires `op` string. Add similarly in `ExpressionNode.evaluate()`, `_binaryLabel()`, and `BINARY_PRECEDENCE`.
- `consumable`: requires `consumableType` and `amount`. Add new consumable types in `GameScene._handleDrop()`.

**To add a tile:** append an entry to `tiles.json`. It automatically appears in the random reward pool. Rarity weights are in `Constants.js` under `TILE_RARITY_WEIGHTS`.

**To remove a tile:** delete its entry. Any existing saves referencing it will show undefined (add null-checks if needed).

---

### Enemies

Enemy data lives in `src/data/enemies.json`. Each entry:

```json
{
  "id":      "enemy_id",
  "name":    "Display Name",
  "hp":      10.0,
  "speed":   0.5,
  "damage":  1,
  "special": "none" | "pierce" | "heal_aura" | "speed_boost" | "spawn_on_death" | "spawn_ork",
  "sprite":  "sprite_key",

  "healRadius":    0.5,
  "healPerSecond": 2.0,

  "speedMultiplier": 2.0,

  "spawnOnDeath": "enemy_id_to_spawn",

  "spawnInterval": 3.0,
  "spawnType":     "ork"
}
```

**To add a new special ability:**
1. Add the JSON with a new `special` string
2. Implement the ability logic in `EnemyManager.update()` — this is where all specials are checked each frame

**Sprites** are referenced by `sprite` key. Place sprite image files in `public/assets/images/enemies/` and load them in `PreloadScene.preload()`. See Art Creation section.

---

### Maps

Map data lives in `src/data/maps.json`:

```json
{
  "easy": {
    "name": "Easy",
    "description": "...",
    "path": [
      { "x": -3, "y": 2 },
      { "x":  0, "y": 2 },
      ...
      { "x":  1, "y": -2 }
    ]
  }
}
```

- Coordinates are in **grid units** (`X_MIN..X_MAX`, `Y_MIN..Y_MAX`, i.e. -3 to 3)
- The **last point** in the path is the castle position
- Segments must be axis-aligned (horizontal or vertical) for clean path rendering
- To add a map difficulty: add a new key to `maps.json`, then add the option card in `MapSelectScene.js`

---

### Waves

Wave data lives in `src/data/waves.json`. Each entry:

```json
{
  "wave":          5,
  "spawnInterval": 1.5,
  "enemies": [
    { "type": "ork",      "count": 8 },
    { "type": "ork_boss", "count": 1 }
  ],
  "isBossWave": true,
  "bossNote":   "First Ork Boss"
}
```

- `wave` must match the 1-based wave number (1 through `TOTAL_WAVES`)
- `spawnInterval` — seconds between each enemy spawn
- Enemies spawn in order: all of `enemies[0]`, then all of `enemies[1]`, etc.
- `isBossWave` is metadata only (used for UI/notes; no gameplay effect)
- To add more waves, increase `TOTAL_WAVES` in `Constants.js` and add entries

---

## Art Creation

### Philosophy

The game has two distinct visual layers:
1. **Pixel-art field** (inside the left square): everything here is rendered at 320×320 and scaled up with nearest-neighbor. Keep it lo-fi.
2. **UI panels** (right side): built entirely from Phaser geometry and text — no images needed.

### Files I Need You to Draw

All assets belong in `public/assets/images/`. Load them in `PreloadScene.preload()` using `this.load.image(key, path)` or `this.load.spritesheet(key, path, { frameWidth, frameHeight })`.

#### Enemy Sprites (16×16 pixel art PNGs)

One sprite per enemy type. Name them to match the `sprite` field in `enemies.json`:

| Key | File | Notes |
|-----|------|-------|
| `enemy_ork` | `enemies/ork.png` | 16×16 px, green/brown warrior |
| `enemy_ghost` | `enemies/ghost.png` | 16×16 px, translucent blue |
| `enemy_goblin` | `enemies/goblin.png` | 16×16 px, small purple figure |
| `enemy_golem` | `enemies/golem.png` | 16×16 px, grey rocky figure |
| `enemy_armored_goblin` | `enemies/armored_goblin.png` | 16×16 px, goblin with armour |
| `enemy_healer` | `enemies/healer.png` | 16×16 px, white/pink healer |
| `enemy_wizard` | `enemies/wizard.png` | 16×16 px, robed figure |
| `enemy_ork_boss` | `enemies/ork_boss.png` | 16×16 px, large ork |
| `enemy_goblin_boss` | `enemies/goblin_boss.png` | 16×16 px, large goblin |

Draw facing **right**. The game will horizontally flip the sprite when the enemy moves left. Do not draw a mirrored version.

#### Health Bar States (10 images, pixel art PNGs)

10 health bar images, each 14×3 pixels (or scale as desired), showing 100%, 90%, ..., 10% HP. Name them:

`public/assets/images/health_bars/hp_10.png` through `hp_100.png` (step 10)

The code currently draws health bars procedurally. To switch to sprites, load them in `PreloadScene` and update `FieldRenderer._drawHealthBar()`.

#### Castle Sprite (32×32 pixel art PNG)

`public/assets/images/castle.png` — a tower/castle silhouette, 32×32 px. Load in `PreloadScene` and replace the placeholder in `FieldRenderer._drawCastle()`.

#### Main Menu Background Art (PNG)

`public/assets/images/menu_bg.png` — the hand-drawn art for the main menu. This should include:
- "but with lasers" in scratchy red handwriting
- Childish doodles (arrows, stars, scribbles, drawings around the exam paper)

Do NOT draw the formal "Calculus I" text or buttons — those are generated by code. Size to match `window.innerWidth × window.innerHeight` or use a large canvas (e.g., 1920×1080).

Load it in `MainMenuScene.preload()` and add with `this.add.image(0, 0, 'menu_bg').setOrigin(0, 0)` behind the text elements.

#### Rarity Emphasis Animations

Three small images displayed behind the tile card during tile selection, for uncommon/rare/legendary tiles:

| File | Rarity | Suggestion |
|------|--------|------------|
| `public/assets/images/rarity_uncommon.png` | Uncommon | Small sparkle burst (cyan) |
| `public/assets/images/rarity_rare.png` | Rare | Glowing rays (orange/gold) |
| `public/assets/images/rarity_legendary.png` | Legendary | Large starburst with particles (purple) |

These can be spritesheet frames for animation. Load in `PreloadScene` and add in `TileSelectionUI._revealCard()`.

#### Warning Icon

`public/assets/images/warning.png` — hand-drawn red octagon with a white exclamation mark (`!`). Used as the incoming-enemy hover indicator at the start of the path. Load in `PreloadScene` and replace the `circle + '!'` in `HUD._build()`.

### How to Hook Up Loaded Images

After drawing and placing an image file, add the load call to `PreloadScene.preload()`:

```javascript
this.load.image('enemy_ork', 'assets/images/enemies/ork.png');
```

Then replace the placeholder drawing code in the relevant renderer with:

```javascript
// In FieldRenderer._drawEnemies():
this._rt.draw('enemy_ork', x - ENEMY_SPRITE_PX/2, y - ENEMY_SPRITE_PX/2);
// For horizontal flip (facingRight = false):
// Use a separate flipped texture or draw with negative scale via a temp sprite
```

For pixel-art sprites inside the RenderTexture, create a temporary off-screen sprite and draw it:

```javascript
const tmpSprite = this.scene.make.sprite({ key: 'enemy_ork', add: false });
if (!enemy.facingRight) tmpSprite.setFlipX(true);
this._rt.draw(tmpSprite, fx - 8, fy - 8);
tmpSprite.destroy();
```

---

## Audio

### Placeholder Audio

Placeholder silent WAV files are at `public/assets/audio/`. Replace each with a real sound to activate it.

### Sound Files to Create

| File | Key | Trigger | Suggested character |
|------|-----|---------|---------------------|
| `public/assets/audio/click.wav` | `click` | Any button press | Short soft click, ~50ms |
| `public/assets/audio/pop.wav` | `pop` | Tile dropped in legal position | Satisfying "pop", ~100ms |
| `public/assets/audio/error.wav` | `error` | Illegal drop, can't start wave | Short buzzer/thud, ~200ms |
| `public/assets/audio/pew.wav` | `pew` | Laser fires | "Pew" laser sound, ~150ms |
| `public/assets/audio/enemy_die.wav` | `enemy_die` | Enemy dies or reaches castle | Short impact/splat, ~200ms |

All sounds should be **mono WAV** at 22050 Hz or 44100 Hz. Stereo is fine but unnecessary. Keep files small (< 100 KB each).

Volume is controlled globally by `this.sound.setVolume(t)` where `t ∈ [0, 1]`. Individual plays use `{ volume: state.volume * multiplier }`.

To add a new sound:
1. Place the WAV at `public/assets/audio/yourkey.wav`
2. Add `this.load.audio('yourkey', 'assets/audio/yourkey.wav')` to `PreloadScene.preload()`
3. Play it with `this.sound.play('yourkey', { volume: ... })`

---

## Running the Game

```bash
npm install        # install Phaser + Vite
npm run dev        # dev server at http://localhost:3000
npm run build      # production build to /dist
npm run preview    # preview production build
```

The dev server supports hot module replacement, though game state resets on reload.
