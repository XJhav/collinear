# Calculus I, but with lasers

This is a game that will be built using Phaser and deployed as a web game.

> Note, there are many numbers in this document that are subject to change
after testing a balancing, so listed below are all of the numbers that I want
you to have easily changeable as constants or variables:

- TOTAL_WAVES = 25
- TILES_TO_CHOOSE_FROM = 3
- X_MIN = -3
- X_MAX = 3
- Y_MIN = -3
- Y_MAX = 3
- CASTLE_MAX_HP = 10
- LASER_HIT_RADIUS = 0.25 (grid units; enemy must be within this distance of the laser curve to be hit)
- TILE_RARITY_WEIGHTS: Common = 50%, Uncommon = 30%, Rare = 15%, Legendary = 5%

## Game Overview

This is a 2d tower defense game where you use algebraic functions made up of
mathematical symbols to control the towers. Enemies will move along a path
like in many other tower defense games, but there will be no placeable
towers, only lasers that shoot from one side of the screen to the
other. These lasers won't only be fired in straight lines, they
will follow a path such that their position corresponds to a function
f(x). For example, if $y = x^2$, the laser beam would travel from the top
left of the screen, down in a parabolic arc to the origin, then back up to
the top right.

These equations are built from tiles that contain numbers, operators, and
variables. You will have an inventory of these tiles that you can drag and
drop onto a line that says "$y_1=$", so dragging and dropping a 1, a +,
and an x onto that equation will make the bullets move diagonally upward
linearly though (0,1). Additionally, there will also be "$d_1=$" that
corresponds to damage as a function of x and y, and
"$r_1=$" which corresponds to the fire rate (how often
the laser is fired per second). You will start off with just one laser,
i.e. $y_1$, $d_1$, $r_1$, but you will be able to gain more lasers like
$y_2$, $d_2$, $r_2$, etc.

At the end of each tower defense wave, you will be able to choose 1 tile
from a pool of TILES_TO_CHOOSE_FROM random tiles to add to your inventory.
You must survive TOTAL_WAVES to win the game.

## Implementation Details

Use Vite as the build tool.

You are free to make any choices that you like to create this 2D Phaser game.
Follow good practices

During your creation process, you will be storing a lot of information in
claude_response.md at the root of the crate.

I need to be able to understand the codebase very well, so leave a verbose
description of the codebase in the "Architecture" section of the claude_response.md.

## Details and User Stories

### Settings

- The player will be able to manipulate the following settings in a
settings menu, both in the in-game pause menu, and in the main menu
  - The player will be able to change the volume with a slider
  - The player will be able to mute the game

### Gameplay Details

The goal of the game is to defend your castle using lasers that follow
mathematical equations.

#### Lasers

Details of the lasers are specified in the "Equations" section below.

- Every time a laser is shot, the game engine test positions
along the laser's path function (i.e. "$y=$" or "$x=$") starting from the
minimum point (minimum x for y=f(x) lasers, minimum y for x=f(y) lasers),
traveling until it hits an enemy or reaches the max point.
  - Ex. When a laser that travels as a function of x is fired, it will
  either hit the leftmost enemy, or reach the end of the grid. (With the
  exception of enemies that are pierced, in which case the laser will
  continue after hitting the enemy)
  - The laser visually draws only up to the hit point — it does not render
  the rest of the curve beyond where it stopped.
  - An enemy is considered "hit" if it is within LASER_HIT_RADIUS grid units
  of the laser's curve at any sampled point
  - Implement however you like and is relatively efficient
- When the laser hit's an enemy, it will deal damage to it according
to the "$d=$" damage function.
- The laser will fire "$r=$" times per second
  - If "$r=$" evaluates to a value ≤ 0, clamp to a minimum fire rate of once
  per 5 minutes. The equation is still considered valid/compiling — the laser
  just fires extremely rarely.

#### Equations

Every laser will correspond to 3 equations:

- A damage function: "$d_n=$" (can contain x and y tiles; x and y correspond
  to the enemy's position when it gets hit by the laser)
- A fire rate function: "$r_n=$" (cannot contain x or y tiles; always evaluates
  to a constant or time-based value)
- A position function: Alternates between "$y_n=$" and "$x_n=$"
  - 'Alternate' meaning you will start with a y= laser,
  your next laser will be x=, then y=, etc.

Every equation is made up of a base (like "$d=$" or "$y=$") and a set of tiles
(details below).

Every equation also has a capacity. An equations capacity dictates how many tiles
you can fit in the equation. The sum of the tiles' weights in an equation, must be
less than or equal to the equation's capacity, otherwise you cannot put the tile
in the equation.

When you will start the game, you will have 1 laser and thus 3 equations to work with

When you obtain the initial laser or any new lasers, the equations will be initialized
in the following manner:

- "$y_n=0$" or "$x_n=0$" (capacity = 5)
- "$d_n=1$" (capacity = 5)
- "$r_n=2$" (capacity = 5)

This means that you will start with a 0 tile, a 1 tile, and a 2 tile.

Your starting inventory is empty — you have no additional tiles beyond those
placed in the initial equations. You earn new tiles after completing each wave.

When you receive a new laser (after waves 5 and 15), its equations are
initialized with new 0, 1, and 2 tiles. These tiles are part of those
equations but can be dragged out into your inventory like any other tile
(as long as the equations still compile).

#### Tiles

Every tile will have:

- Type (implement however you like)
  - One of the following:
	- Number (ex. 2)
	- Binary Operator (ex. +)
	- Unary Operator (ex. sin(_))
	- Consumable
- Rarity (an enum)
  - Common
  - Uncommon
  - Rare
  - Legendary
- Weight int (unless it's consumable)
- Exclusions (implement however you like)
  - This tells which type of equation you cannot place a tile in. Detailed here:
  - Most tiles will have no exclusions
  - Here are all of the exclusions:
	- You can't put a 'y' in a 'y = ' equation
	- You can't put an 'x' in a 'x = ' equation
	- You can't put an 'x' or a 'y' in an 'r = ' equation

Tile data will be stored in a JSON file and should be easily extendable.
Detail how to add/remove tiles in the "Gameplay Extension"/"Tiles" section
of the claude_response.md

Here are all of the tiles I want you to implement (they should be pretty self explanatory):

- 0: Number, Common, Weight = 0
- 1: Number, Common, Weight = 1
- 2: Number, Common, Weight = 1
- -1: Number, Common, Weight = 1
- -2: Number, Common, Weight = 1
- 3: Number, Common, Weight = 2
- -3: Number, Common, Weight = 2
- 5: Number, Uncommon, Weight = 4
- 0.5: Number, Uncommon, Weight = 1
- x (equal to the x-position on the grid): Number, Uncommon, Weight = 1, (exclusions are 'x=' and 'r=')
- y (equal to the y-position on the grid): Number, Uncommon, Weight = 1, (exclusions are 'y=' and 'r=')
- (t % 3) (equal to the time in sec since the wave started, mod 3): Number, Rare, Weight = 1
- (t / 5) (equal to the time in sec since the wave started): Number, Legendary, Weight = 5

- 'sin(_)': Unary Operator, Uncommon, Weight = 1
- '(_)' (Parenthesis): Unary Operator, Uncommon, Weight = 1
- '-(_)' (Negated Parenthesis): Unary Operator, Uncommon, Weight = 1
- '3sin(_)' (3 times sin): Unary Operator, Rare, Weight = 3
- 'ceil()' (Ceiling): Unary Operator, Rare, Weight = 2
- '2^(_)' (2 to the_): Unary Operator, Legendary, Weight = 8

- '-' (Subtraction): Binary Operator, Common, Weight = 2
- '+' (Addition): Binary Operator, Uncommon, Weight = 2
- '*' (Multiplication): Binary Operator, Rare, Weight = 5
- '/' (Division): Binary Operator, Rare, Weight = 1
- '^' (Exponentiation): Binary Operator, Legendary, Weight = 8

- "Capacity +2" (The tile image should just be a unicode star U+1F7CA):
Consumable, Common, Increases capacity of an equation by 2
  - Drag onto an equation to use
- "Capacity +3" (The tile image should just be a bigger unicode star U+1F7CC):
Consumable, Uncommon, Increases capacity of an equation by 3
  - Drag onto an equation to use
- "Castle Health +3" (The tile image should just be a unicode heart U+2764):
Consumable, Uncommon, Increases castle health by 3, doesn't exceed max health
  - Drag onto the castle sprite in the field to use (only usable between waves
  when tiles are draggable)
- "Capacity +5" (The tile image should be a biggest unicode stars U+1F7D0):
Consumable, Rare, Increases capacity of an equation by 5
  - Drag onto an equation to use

#### Maps

Map data stores the path that the enemies will follow in terms of grid positions.
The grid that spans the 'field' subviewport goes from (X_MIN, Y_MIN) to (X_MAX, Y_MAX)

The minimum and maximum grid positions will be relatively small integers

There will be 3 maps: Easy, Normal, Hard. The difficulty only changes the
path — wave compositions and enemy stats are the same across all difficulties.

Map data should be stored as JSON like
{"easy_map": [{ list of points }], "normal_map": [{list of points}], etc.}

The last point listed in a map will be the position of the castle, where the
enemies reach to deal damage.

Create some placeholder map data, but make it easily changeable. Detail how
to change the maps in the "Gameplay Extension"/"Maps" section of the
claude_response.md

#### Enemies

Every enemy will have:

- Health
  - Max Health float
  - Current Health float
  - Spawned enemies, current health = max health
- Speed: float distance/sec
- Damage: int (how much damage it does to castle)
- Sprite
- Noise

Some enemies will have special abilities that will require unique
information stored in the JSON/resources.

Enemy data will be stored in a JSON file and should be easily extendable.
Detail how to add/remove enemies in the "Gameplay Extension"/"Enemies" section
of the claude_response.md

Enemies simply lerp along the path specified in the selected map JSON/resources until
they reach the last point, which is the castle. Once reaching the end, they will
deal their damage to the castle and die.

Here are all of the enemies that I want you to create for me (don't make sprites):

- Ork
  - HP: 1.0
  - Speed: 0.5
  - Damage: 1
  - Special Ability: None
- Ghost
  - HP: 3.0
  - Speed: 0.5
  - Damage: 1
  - Special Ability: Lasers will pierce ghosts, meaning that if a laser hits
  a ghost, it will continue to travel and hit enemies with greater x-positions
  than the ghost. (or y-positions if the laser travels as a function of y)
- Goblin
  - HP: 4.0
  - Speed: 0.75
  - Damage: 1
  - Special Ability: None
- Golem
  - HP: 15.0
  - Speed: 0.25
  - Damage: 1
  - Special Ability: None
- Armored Goblin
  - HP: 10.0
  - Speed: 0,4
  - Damage: 2
  - Special Ability: On death, spawns a goblin
- Healer
  - HP: 10.0
  - Speed: 0.3
  - Damage: 1
  - Special Ability: Heals enemies within a 0.5m radius by 2.0 HP per second.
  (including self)
- Wizard
  - HP: 20.0
  - Speed 0.4
  - Damage: 3
  - Special Ability: Nearest enemy gets 2x speed (not including self)
  (doesn't stack, 2x speed from wizard is the max)
- Ork Boss
  - HP: 20.0
  - Speed: 0.25
  - Damage: 3
  - Special Ability: Spawns an ork at is position every 3 seconds.
- Goblin Boss
  - HP: 50.0
  - Speed: 0.5
  - Damage: 5
  - Special Ability: None

#### Waves

The enemies in each wave will be explicitly defined in JSON files. Each wave should include configurable spawn timing/spacing
intervals between enemies. Create some placeholder waves, but detail how to change
them in the "Gameplay Extension"/"Waves" section of the claude_response.md.

Waves 5, 15, and 25 are boss waves:

- Wave 5: First Ork Boss appears
- Wave 15: First Goblin Boss appears
- Wave 25: First Wizard appears (this is the final wave by default)

#### Lasers and Progression

After waves 5 and 15, the tile selection screen appears first (as normal),
and then the new laser is awarded. After wave 25 (or TOTAL_WAVES if changed),
the player wins.

#### Win/Lose Screens

- When the player wins (survives all waves), a "You Win" screen appears
  immediately (no tile selection screen after the final wave) with a stats
  summary (waves survived, enemies killed, tiles collected, etc.)
- When the castle reaches 0 HP, a "You Lose" screen appears with the same
  stats summary
- Both screens should have a "Return to Menu" button

### UI Layout

#### Main Menu UI

- Title Card as described in the Art section
- A play button, but instead of saying "Play", it says "Start Course";
this button will open a map selection screen where the player chooses
Easy, Normal, or Hard before starting a new game.
- A settings button that opens the settings menu with the settings
described in the settings section

#### In-Game UI

The in-game UI will be divided into three 'subviewports' (this is simply
the word I am using to describe the separate UI areas):

- The 'field' where the tower defense stuff takes place
  - Enemies move along the path
  - Lasers are fired
  - etc.
- The equations window:
  - This is where you build equations with tiles
  - i.e. where it says "$y_1=$", "$d_1=$", "$r_1=$", etc.
  - This is where you drag tiles to from your inventory
- The inventory window:
  - This is where you drag tiles from and where new tiles
  will go when you receive them

##### Size of each 'Subviewport'

> The following section is described under the assumption that the horizontal
length of the player's viewport is significantly larger than the vertical width;
This will usually be the case since this will be a web game. Based on the layout
for these types of screens, I would like you to handle the cases for different
screens however you see fit

- The 'field' viewport will be a large square (equal length and width)
on the left side of the screen.
  - This leaves a large (probably verically dominant) rectangle on the right
  side of the screen...
- The remaining rectangle will be split vertically into the two remaining
subviewports by a thick horizontal black line: The equations window will be
on the top and the inventory window will be on the bottom.
  - Ex. 1920x1080 viewport: the field will be 1080x1080 on the left side
  of the screen. The equations window will be 420x540 on top of the
  inventory window which is also 420x540.

##### The Inventory Window

- This window is simply a grid list of all the player's tiles, organized
into three sections according to tile type (Number, Binary Op., Unary Op., Consumable)
  - You will be able to drag and drop these tiles, and they will give
  proper feedback (detailed in Art section)
  - If you don't drop a tile in a valid place, it should snap back to it's
  place in the inventory window.

##### The Equations Window

- This window will essentially just be a list of equations arranged vertically.
  - You will need to be able to scroll vertically, only if the number
  of equations is too large and they get cut off
  - How this window should look is detailed in art section
- The equation editor displays like a Desmos input bar: a linear token string
  (e.g. `sin(2+3)`), not a 2D nested visual. Standard PEMDAS/BODMAS order of
  operations applies when evaluating.
- You will be able to drag and drop tiles into these equations in the following way
  - Every equation will start with one blank tile space to the right of the
  equals sign as the starting off point
	- You cannot place anything to the left of equals sign
	(the "$y_1=$", "$d_1=$") will just be text
  - Binary Operators:
	- You can put binary operators to the left or right of number/unary operator terms
	  - This will create a blank on the opposite side of the operator
	  relative to the number
	  - Ex. if you put a '+' to the left of the '2' in 'd = 2', the resulting
	  expression will be 'd = _ + 2'. (which will not evaluate because of the blank)
	  - Chaining is allowed: e.g. placing another binary operator to the left of
	  the blank in `d = _ + 2` yields `d = _ - _ + 2`. The equation won't
	  compile until all blanks are filled.
  - Numbers:
	- Numbers can be placed in blanks to fill them.
	- Ex. if you have 'y = 2 + _', you can drag in a 1, you will get
	'y = 2 + 1' (which evaluates to 3)
  - Unary operators:
	- You can put unary operators into any blanks
	- Unary operators will create a blank inside them (their argument slot)
	  - Ex. if you have 'r = 2 + _' and you put a 'sin(_)' into the blank,
	  you will have 'r = 2 + sin(_)' (which will not evaluate because of the blank)
  - You can also drag tiles back into the inventory section to remove them from
  equations. Removing a tile from an equation will leave a blank `_` in its
  place; the equation will not evaluate until the blank is filled again.
  - Consumable Tiles are special:
	- You will be able to drag them onto equations and they will be destroyed
	after dropping them in a legal place.
	- Ex. a consumable can increase the capacity of an equation, just once
- You should only be able to drop tiles into legal places, otherwise they should
snap back to the inventory window. You also cannot drop tiles into equations
whenever the tile's weight would cause the equation to exceed capacity
- When a player grabs a tile, all of the possible locations that the tile can
be placed should be highlighted in the color of the corresponding tile
  - It should still highlight locations that would exceed capacity, but
  the tile should snap back to the inventory on drop, and the capacity
  text should pulse red.
- There should be a label in the bottom right corner of each equations
general area, that says "{current total weight} / {equaion's capacity}"
- An equation should be evaluatable when there are no remaining blanks.
  - An equation that evaluates to infinity, NaN, or division by zero is
  considered non-compiling — the player cannot start the wave and should
  receive visual feedback indicating the problematic equation.
  - Standard mathematical order of operations applies (PEMDAS/BODMAS):
  exponentiation before multiplication/division before addition/subtraction.
  - You cannot start the next wave until all equations evaluate
- If a wave is currently going on, then you shouldn't be able to drag tiles
or manipulate equations in any way.

##### The Field

- At the top middle of the field, there will be a button that says start wave
  - This will allow enemies to start spawning
  - This will make the lasers start firing
  - This button is disabled and greyed out both when the equations don't
  evaluate and when a wave is currently going on.
- At the top right of the field there is a wave indicator that shows what wave
you are on by simply saying "3/TOTAL_WAVES".
  - It will start at 1, and when you clear wave 1, it will increment 2.
  - This means that if it says TOTAL_WAVES/TOTAL_WAVES, you have one wave left

###### When the player is in between waves

- Right after the very beginning of the path, there is a hoverable image
that when hovered over, shows a tooltip style popup with a list of all the incoming
enemies.
  - Ex. for a wave with 5 x enemy 1 and 2 x enemy 2: on hover, a small window
  with a white background pops up with a vertical list showing:
    - {enemy 1 pic} x 5
    - {enemy 2 pic} x 2

###### On Wave Start

- Tiles are no longer draggable
- Equations can no longer be manipulated

###### On Wave Finish

- Tiles are once again draggable
- Equations can once again be manipulated
- The tile selection menu appears

###### Tile Selection Menu

- As soon as the player finishes a wave, TILES_TO_CHOOSE_FROM buttons
will appear on the screen (animation in art section) each with new tiles
to choose from arranged horizontally next to each other.
  - The player can select a tile to add to their inventory
- Below these buttons, will be text that says "Sacrifice to Reroll: _"
  - Dragging a tile from the inventory or equations into the blank
  will reroll the TILES_TO_CHOOSE_FROM random tiles. If the tile came
  from an equation, it leaves a blank `_` in its place. The player
  can reroll unlimited times as long as they have tiles to sacrifice.

### Style & Art

> Very important implementation note: If I ask for formal looking text or something
that can be written as a font, I would prefer for you to implement the style and art. If I ask
for something hand drawn, I want you to use a placeholder image and tell me where I
can put image files (svg for repeated images like tiles, and png for one-time-uses
like title screen) ("where" meaning which paths) to make the game use the correct
assets. Detail exactly how you want the images created and what I need to do with them
in claude_response.md file in the "Art Creation" section

> **Art Architecture Note:** The 'field' subviewport is **pixel art** — it should be
rendered at a low resolution and scaled up with nearest-neighbor filtering so everything
inside it looks pixelated. The field subviewport resolution should be **320×320 pixels**
(giving roughly 40–42 px per grid unit for the 6-unit-wide grid, with room for axis labels),
scaled up to fill the square region on screen. All sprites and textures inside the field
(enemies, castle, path, grid) use pixel-art textures at the sizes described below.
Everything **outside** the field (the inventory window, equations window, tile cards,
buttons, labels, the pause menu, settings, win/lose screens, and tile selection UI)
should be built entirely from **Phaser UI elements** styled to look as colorful and polished as possible —
no images required for UI. The only exception is the main menu title card, which
will use a hand-drawn image asset supplied by me.

I want art style of this game to make it seem like a child has been scribbling
on the syllabus/notes/exam of a Calculus I class. This means that the art style
will be partly very formal, clean, and somewhat boring, and partly fun, childish,
and messy. I will be made up of a lot of text written in fonts, a lot of text that
will be hand-drawn by me to look like a child wrote it, and a lot of childish images
drawn by me.

#### In Game Art (In reference to the UI section above)

> **Pixel art field:** Everything described in this section that appears inside the
field subviewport is pixel art rendered at 320×320 and scaled up with nearest-neighbor
filtering. Enemy sprites should be **16×16 px**; the castle sprite should be **32×32 px**.
The grid, path, lasers, and health bars are all drawn procedurally in code (no images needed for those).

- The "Field"
  - I want the background of the "field" where the enemies travel along the path
  to be a grid with two labeled axes and labeled integer increments like you would
  see on a Calculus exam that you need to draw a graph.
    - The Axes will be slightly thicker black lines, and the grid will be made up of
    thin light grey lines.
    - This should be generated with code so it adapts to the subviewport resolution
    and grid constants.
  - I want the path to be made up of just two parallel thick black lines (that pivot
  with corners) that the enemies move in between
    - The path will correspond to the selected map data json/resources
  - The Castle will be a hand-drawn image at the very last point of the path
    - The castle will have a health bar above it, using the same 10-state
    hand-drawn health bar system as the enemies
- The Enemies
  - Enemy sprites are hand-drawn **16×16 pixel textures** (a distinct sprite per enemy type).
  - I want their x axis to be flipped if they start moving left and
  unflipped if they start moving right
    - Their x flippedness should be independent of vertical movement, so if they
    go right then down, then they are horizontally unflipped, but if they go left
    then down, then they are flipped.
    - There should be no vertical flipping
  - They should simply lerp from point to point along the path.
  - They should have a hand-drawn health bar above the top of their sprite
    - The health bar won't actually be moving or scaling, I will draw 10
    different health bar states: 100% HP, 90% HP,..., 10% HP, and it will
    show the corresponding sprite of their HP rounded up to the nearest 10%.
    So an enemy with 92% HP will show the 100% HP bar, and one with 67% will
    show the 70% health bar.
- The Tiles:
  - Tiles live **outside** the field subviewport (not pixel art). They should look as polished and colorful as possible.
  - The tile background is a styled panel element with a solid color, rounded corners, and black border. There should be a smaller number
  in the bottom right corner of the tile that denotes the tile's weight.
    - Ex. If a tile is a '2', it will be a childish 2 label overlaid on top of
    the tile background Control node.
  - The color of the background will correspond to what type of tile it is:
    - Numbers: A Baby Blue #3dabff
    - Binary Operators: A (Barely pinkish) Red #ff3d51
    - Unary Operators: Light Lime Green #bcff47
    - Consumables: Yellow #ffdd00
  - The colors will be handled by code
  - Important and complex note: Some tiles will need expandable when you lay tiles on top of one another:
    - This will mostly happen when using unary operators
	- Ex. "sin()" will be written by a font, but it needs to be expandable such that
    you can put a number in it, or whole operations:
	  - "sin(2)"
	  - "sin(3+e^2)" is larger
    - The implementation details of this are up to you, just make sure to
    tell me how this works, how the images must be drawn, and what else I
    will need to configure after drawing the art.
- The Laser
  - The laser is drawn **inside the pixel art field subviewport** as a line,
  so it inherits the pixelated look of the field.
  - Each laser will simply be a line that corresponds to the function of y.
  - When the laser is fired, it will pulse to a maximum thickness (specified
  below), and then lerp from that maximum thickness back to 0 in time for the
  next shot.
    - Meaning that the laser will be prominent when fired, and then gradually
    grow thinner until the next shot is fired
  - The (maximum) thickness of the line will correspond to log(damage) (note that
  if the laser changes as a function of x and y then it will have a variable
  thickness)
  - Each laser will have a different color, whenever the laser is obtained,
  a random color will be picked from seven colors:
    - red, orange, yellow, green, blue, purple, pink
      - You pick the exact hex values, but leave it easily adjustable
    - Don't let two lasers correspond to the same color unless there are
    more than seven lasers at once (which will never happen)
  - The rendering of the laser requires no images; it is done entirely in code.
  - Between shots — both when no wave is taking place and in the gaps between
  firings during an active wave — the laser is shown as a 0.5 opacity dashed
  line with the proper color and thickness. The dashed line will be animated
  such that the dashes are slowly moving left to right.
- Drag and drop UI
  - All drag-and-drop UI lives **outside** the pixel art field and is built
  from styled UI elements to look colorful and polished.
  - Equations Window
    - The $y_1=$, $d_1=$, "$r_1=$" labels will be in a LaTeX-looking font,
    implemented as styled text elements.
    - There should be a thin horizontal grey divider separating each $y_1=$,
    $d_1=$, and $r_1=$, stacked vertically — similar to Desmos's sidebar.
    - There should be a thicker black divider separating $r_1=$ from
    $y_2=$ when more than one laser is active.
    - A colored rectangle spanning the section for each laser to the left of
    its $y_n$, $d_n$, $r_n$ rows denotes the laser's color.
  - Tile Inventory Window
    - A grid of tile elements organized into sections by type
    (Numbers, Binary Ops., Unary Ops., Consumables), all styled as
    described in the Tiles section above.
    - When you hover over a tile it will be tinted white, and when
    you grab it by dragging with left click, it will highlight all of the
    possible positions that you can place it in each equation. This is
    relatively complex and will require some evaluating, more details about
    what should be highlighted are detailed in the UI section where I talk
    about what you can place where.
- Tile Picking UI
  - After completing a wave and you get to pick tiles, TILES_TO_CHOOSE_FROM
  large rounded square buttons arranged horizontally next to one another should
  fall from the top of the screen (easing: 'back out'). Each button will (eventually, but
  not immediately; details below) show a large version of the tile that you can
  choosing. If the tile is uncommon, rare, or legendary, the tile will be overlayed
  on top of a little rarity emphasizing animation that I will draw for each rarity.
    - When they fall initially, the buttons will show random tiles that are shuffling
    every .25 seconds or so, like a slot machine sort of thing. (These displayed random
    tiles are just for show and are irrelevant in what will actually be picked).
      - These random tiles will have grey tile backgrounds
    - Then, after the falling animation is finished, one by one from left to right,
    the tiles will stop shuffling on the actual tile that the player can
    choose, the tile color will turn to the proper color, and the rarity
    emphasizing image will be displayed behind the tile.
    - The shuffling will stop on a per button basis from left to right every
    0.5 seconds.
    - Ex. Wave is finished, TILES_TO_CHOOSE_FROM buttons start falling from
    the top of the screen, when they reach the middle, the leftmost button tile
    stops shuffling and becomes colorized, then, 0.5 seconds later, the
    second leftmost button stops shuffling in the same way, then 0.5 seconds
    later the next, etc. until the all tiles stop shuffling. At this point, the
    player can click a button to select a tile or reroll.
  - The sacrifice to reroll button will be placed on the field below the
  tile selection buttons. It will be childish handwriting text with an empty
  square as an indicator of where to drag the tile to sacrifice. The player
  can reroll unlimited times, as long as they have tiles to sacrifice.
	- After a player drags a tile onto the "Sacrifice Tile to Reroll", the
    shuffling animation will start again, and stop from left to right on
    the new, rerolled tiles.
  - The buttons will be tinted white when the player hovers over them,
  and the selected tile will stay tinted white as it animates off the screen.
  - After selecting, the tiles will all fall off the bottom of the screen,
  easing: 'back in'. When that animation is over the player will again
  be able to start the next wave
- Menu UI
  - Start wave button (With disabled version for when you can't start wave)
    - This will simply be a button with a childish handwriting font that
	says "Start Wave"
  - Wave indicator
	- Same childish handwriting font that says "{current wave #} / TOTAL_WAVES"
  - Incoming enemy warning hover
    - A hand-drawn image of a red octagon with an exclamation point in it
  - Pause button
    - Formal looking button that brings up the formal looking pause menu
    with manipulable settings

If I forgot to talk about UI feedback like tinting buttons on hover, or other
general UI feedback stuff, add it in as you see fit.

#### Main Menu Art

- I want the title screen to have "Calculus I" written in an extremely formal font,
as if it is the title of the syllabus for a Calculus class
- In scratchy handwriting below the "Calculus I", I want it to say "but with lasers"
in red pen (pen meaning solid line).
- The play button that says "Start Course" and the settings button are also formal
looking
  - The settings button brings up a formal looking settings menu
- There would be some other childish drawings scattered around the menu

I would like to draw the main menu art on one big image, excluding the formal text
and ui. So I would draw the "but with lasers" and some other childish images,
and the the "Calculus I" and UI would just be text and UI components.

### Audio

Very simple audio

- When you click any UI button, there is a _click_ noise,
- When you drop a tile in a legal place, there is a pop noise
- When you drop a tile in an illegal place or remove it
from an equation, there is an error noise
- When you click the start wave button and you can't start a wave,
there is an error noise
- Whenever a laser fires, there is a _pew_ noise
- Whenever an enemy dies or deals damage, it will play its noise.

Use placeholder sounds for all of these. If I need to create these sounds,
detail where I need to put them in the Audio section of the claude_response.md
