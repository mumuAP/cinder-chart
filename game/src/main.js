// The page: size the canvas, run the fixed-step simulation, and draw the chart, the interface
// and the two full-screen cards. A `?shot=` parameter stages one of the screenshot poses and
// then holds the frame still.

import { CONFIG } from './config.js';
import { SITES } from './chart-data.js';
import { addStop, callTug, clearRoute, createGame, engage, removeLastStop, setMode, stepGame } from './simulate.js';
import { createCamera, drawChart, panCamera, recentreCamera, siteAt, updateCamera } from './chart-view.js';
import { buttonAt, drawHud, hudLayout } from './hud.js';
import { drawMinimap } from './minimap.js';
import { drawBriefing, drawReport } from './report-view.js';
import { createInput } from './input.js';
import { applyShot } from './shot-poses.js';

const STEP = 1 / 120;
const canvas = document.getElementById('view');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

let width = window.innerWidth;
let height = window.innerHeight;
let game = createGame();
let camera = createCamera();
let hoverId = null;
let posed = false;
let renderClock = 0;
let carry = 0;

function resize() {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function newVoyage() {
  game = createGame();
  camera = createCamera();
  camera.x = game.ship.x;
  camera.y = game.ship.y;
  carry = 0;
}

function press(id) {
  if (id === 'engage') {
    recentreCamera(camera);
    engage(game);
  } else if (id.startsWith('mode:')) setMode(game, id.slice(5));
  else if (id === 'clear') clearRoute(game);
  else if (id === 'tug') callTug(game);
}

const input = createInput(canvas, {
  onKey(code) {
    if (game.showHelp) {
      game.showHelp = false;
      return;
    }
    if (code === 'KeyR') newVoyage();
    else if (code === 'KeyC') recentreCamera(camera);
    else if (code === 'KeyT') game.poster = !game.poster;
    else if (game.voyage.ended) return;
    else if (code === 'Enter') {
      recentreCamera(camera);
      engage(game);
    } else if (code === 'Digit1') setMode(game, 'drift');
    else if (code === 'Digit2') setMode(game, 'cruise');
    else if (code === 'Digit3') setMode(game, 'burn');
    else if (code === 'Backspace') removeLastStop(game);
    else if (code === 'KeyP') game.paused = !game.paused;
  },
  onPointerDown(x, y) {
    if (game.showHelp) {
      game.showHelp = false;
      return 'briefing';
    }
    if (game.showReport) return 'report';
    // The large-type interface has no button row: every click goes to the chart.
    const id = game.poster ? null : buttonAt(hudLayout(width, height), x, y);
    if (id) {
      if (id !== 'scan') press(id);
      return id;
    }
    return null;
  },
  onDrag(dx, dy) {
    if (game.showHelp || game.showReport) return;
    panCamera(camera, dx, dy);
  },
  onClick(x, y) {
    if (game.showHelp || game.showReport) return;
    const site = siteAt(game, camera, width, height, x, y);
    if (site) addStop(game, site.id);
  },
  onWheel(delta) {
    if (posed) return;
    const next = camera.zoom * (delta > 0 ? 0.9 : 1.1);
    camera.zoom = Math.max(0.34, Math.min(1.7, next));
  },
});

function drawPaused() {
  ctx.fillStyle = 'rgba(3,6,12,0.55)';
  ctx.fillRect(0, 0, width, height);
  ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
  ctx.letterSpacing = '8px';
  ctx.fillStyle = '#eaf4ff';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', width / 2, height / 2);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
}

function draw() {
  const layout = hudLayout(width, height);
  hoverId = null;
  const pointer = input.pointer;
  if (pointer.x >= 0) {
    const button = game.poster ? null : buttonAt(layout, pointer.x, pointer.y);
    if (button) hoverId = button;
    else {
      const site = siteAt(game, camera, width, height, pointer.x, pointer.y);
      if (site) hoverId = site.id;
    }
  }
  drawChart(ctx, game, camera, width, height, renderClock, hoverId);
  if (!game.poster) drawMinimap(ctx, game, layout.minimap, camera, width, height);
  drawHud(ctx, game, layout, hoverId, renderClock, width, height);
  if (game.showHelp) drawBriefing(ctx, game, width, height);
  if (game.showReport) drawReport(ctx, game, width, height);
  if (game.paused) drawPaused();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!posed) {
    if (!game.paused && !game.showHelp && !game.voyage.ended) {
      carry += dt;
      while (carry >= STEP) {
        stepGame(game, STEP, input.state);
        carry -= STEP;
      }
    }
    updateCamera(camera, game.ship, dt, width, height);
    renderClock += dt;
  }
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
resize();
camera.x = game.ship.x;
camera.y = game.ship.y;

if (shotName) {
  const applied = applyShot(game, camera, shotName, { width, height });
  if (applied) {
    posed = true;
    game.showHelp = false;
    renderClock = 12.5;
  }
}

window.cinderChart = {
  get game() { return game; },
  get camera() { return camera; },
  get posed() { return posed; },
  input,
  sites: SITES,
  layout: () => hudLayout(width, height),
  project: (x, y) => ({
    x: (x - camera.x) * camera.zoom + width / 2,
    y: (y - camera.y) * camera.zoom + height / 2,
  }),
  config: CONFIG,
};

requestAnimationFrame(frame);
