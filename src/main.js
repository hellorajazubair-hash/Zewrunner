import './style.css';
import { Game } from './game/Game.js';

const canvas = document.getElementById('game');

function showFatal(message) {
  document.getElementById('fatal-msg').textContent = message;
  document.getElementById('fatal').classList.add('show');
}

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) {
    return false;
  }
}

if (!webglAvailable()) {
  showFatal('Your browser or device does not support WebGL, which Zewrunner needs to render the 3D world.');
} else {
  try {
    const game = new Game(canvas);
    // Handy for automated testing / debugging: open the page with ?debug
    if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) {
      window.__game = game;
    }
  } catch (err) {
    console.error(err);
    showFatal('Something went wrong while starting the game. Please reload the page.');
  }
}
