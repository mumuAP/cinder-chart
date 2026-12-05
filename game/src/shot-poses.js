// Staging for the screenshots. Each pose drives the real game with the real rules — the same
// step function the keyboard uses — until the moment the picture should show, then places the
// camera. Nothing here fakes a number or paints over the game.
//
// Every pose switches on the large-type interface, because a screenshot is read at a fraction
// of its size and the small interface is unreadable there.

import { addStop, engage, setMode, stepGame } from './simulate.js';
import { siteById } from './chart-data.js';
import { posterLayout } from './poster-hud.js';

const STEP = 1 / 120;
const IDLE = { thrustX: 0, thrustY: 0, brake: false, scan: false };
const HOLD = { thrustX: 0, thrustY: 0, brake: false, scan: true };

function until(game, test, limit = 900, input = IDLE) {
  for (let t = 0; t < limit; t += STEP) {
    if (test()) return true;
    stepGame(game, STEP, input);
  }
  return test();
}

function run(game, seconds, input = IDLE) {
  for (let t = 0; t < seconds; t += STEP) stepGame(game, STEP, input);
}

function goTo(game, id) {
  addStop(game, id);
  engage(game);
  until(game, () => !game.leg);
}

function surveyNow(game, id) {
  until(game, () => game.voyage.surveyed.includes(id), 40, HOLD);
}

function flyAndSurvey(game, ids) {
  for (const id of ids) {
    goTo(game, id);
    surveyNow(game, id);
  }
}

/**
 * Put the camera so that a world point sits in the middle of the part of the window the
 * panels leave clear, not in the middle of the window.
 */
function frame(camera, view, wx, wy, zoom) {
  const layout = posterLayout(view.width, view.height);
  const midY = layout.free.y + layout.free.h / 2;
  camera.zoom = zoom;
  camera.x = wx;
  camera.y = wy - (midY - view.height / 2) / zoom;
}

/** Still the frame: no flash, no shake, nothing half-faded. */
function settle(game) {
  game.pulse = 0;
  game.shake = 0;
  game.message = null;
}

/**
 * The cover: the drive lighting for the first leg of a three-leg plan, the find that tuned it
 * still on the banner, and the inner system pulled back far enough to show where the plan goes.
 */
function poseCover(game, camera, view) {
  flyAndSurvey(game, ['shoal', 'bell', 'tallow']);
  for (const id of ['kiln', 'anvil', 'orrery']) addStop(game, id);
  engage(game);
  run(game, 0.32);
  frame(camera, view, 2900, 1540, 0.36);
  settle(game);
}

/**
 * The choice: the same inner system, the plan priced at the fastest drive. Three stops, and the
 * tank cannot pay for the third. The card says so in red and names what the slower drives would
 * have cost instead.
 */
function poseRoute(game, camera, view) {
  flyAndSurvey(game, ['shoal', 'bell', 'tallow']);
  setMode(game, 'burn');
  for (const id of ['anvil', 'orrery', 'harrow']) addStop(game, id);
  frame(camera, view, 3400, 1580, 0.36);
  game.flash = null;
  settle(game);
}

/** Mid-survey at the shattered moon: pulses closing, the arc filling, the find decoding. */
function poseScan(game, camera, view) {
  flyAndSurvey(game, ['shoal', 'bell', 'tallow', 'kiln']);
  goTo(game, 'anvil');
  addStop(game, 'orrery');
  until(game, () => game.scan && game.scan.progress > 0.68, 40, HOLD);
  const site = siteById('anvil');
  frame(camera, view, site.x, site.y, 0.95);
  settle(game);
}

/** The end of it: the Lattice lit, three keys in hand, and the log the voyage made. */
function poseLattice(game, camera, view) {
  setMode(game, 'cruise');
  flyAndSurvey(game, ['shoal', 'bell', 'tallow', 'kiln', 'anvil', 'orrery', 'harrow', 'choir', 'quiet']);
  goTo(game, 'lattice');
  surveyNow(game, 'lattice');
  frame(camera, view, 4250, 1780, 0.32);
  game.showReport = false;
  settle(game);
}

const POSES = {
  cover: poseCover,
  route: poseRoute,
  scan: poseScan,
  lattice: poseLattice,
};

export const SHOT_NAMES = Object.keys(POSES);

/** Run a named pose. Returns the pose name, or null when the name is not one of ours. */
export function applyShot(game, camera, name, view) {
  const pose = POSES[name];
  if (!pose) return null;
  game.showHelp = false;
  game.message = null;
  game.poster = true;
  pose(game, camera, view);
  return name;
}
