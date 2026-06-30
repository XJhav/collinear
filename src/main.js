// ============================================================
// main.js — Phaser game entry point
// ============================================================

import '@fontsource/nunito/400.css';
import '@fontsource/nunito/700.css';
import '@fontsource/fredoka-one/400.css';
import Phaser from 'phaser';
import { PreloadScene }    from './scenes/PreloadScene.js';
import { MainMenuScene }   from './scenes/MainMenuScene.js';
import { MapSelectScene }  from './scenes/MapSelectScene.js';
import { GameScene }       from './scenes/GameScene.js';
import { WinScene }        from './scenes/WinScene.js';
import { LoseScene }       from './scenes/LoseScene.js';

const config = {
  type: Phaser.AUTO,
  width:  window.innerWidth,
  height: window.innerHeight,
  backgroundColor: '#0d1117',
  parent: 'game-container',
  scene: [
    PreloadScene,
    MainMenuScene,
    MapSelectScene,
    GameScene,
    WinScene,
    LoseScene,
  ],
  scale: {
    mode:          Phaser.Scale.RESIZE,
    autoCenter:    Phaser.Scale.CENTER_BOTH,
    width:         window.innerWidth,
    height:        window.innerHeight,
  },
  audio: {
    disableWebAudio: false,
  },
  dom: {
    createContainer: false,
  },
};

// Explicitly load each font face before creating the game.
// document.fonts.ready only waits for already-queued downloads; .load() forces them.
Promise.all([
  document.fonts.load('400 1em "Fredoka One"'),
  document.fonts.load('400 1em "Nunito"'),
  document.fonts.load('700 1em "Nunito"'),
]).then(() => {
  const game = new Phaser.Game(config);
  window.addEventListener('resize', () => {
    game.scale.resize(window.innerWidth, window.innerHeight);
  });
});
