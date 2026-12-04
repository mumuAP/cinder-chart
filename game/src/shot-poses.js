// Staging for the screenshots. Each pose drives the real game with the real rules — the same
// step function the keyboard uses — until the moment the picture should show, then places the
// camera. Nothing here fakes a number or paints over the game.

import { addStop, clearRoute, engage, setMode, stepGame } from './simulate.js';
import { siteById } from './chart-data.js';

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

function aim(camera, x, y, zoom) {
  camera.x = x;
  camera.y = y;
  camera.zoom = zoom;
}

/** Braking into the ringed giant, with the rest of the plan still on the card. */
function poseCover(game, camera) {
  flyAndSurvey(game, ['shoal', 'bell']);
  for (const id of ['tallow', 'kiln', 'anvil', 'orrery']) addStop(game, id);
  engage(game);
  const target = siteById('tallow');
  until(game, () => {
    if (!game.leg) return true;
    const d = Math.hypot(game.leg.targetX - game.ship.x, game.leg.targetY - game.ship.y);
    return d < 250 && game.ship.burn > 1;
  });
  const ship = game.ship;
  aim(camera, ship.x + (target.x - ship.x) * 0.46, ship.y + (target.y - ship.y) * 0.46, 0.92);
}

/** The chart pulled back, with a long plan on the card and the tank warning it carries. */
function poseRoute(game, camera) {
  flyAndSurvey(game, ['shoal', 'bell', 'tallow', 'kiln', 'anvil']);
  game.flash = null;
  for (const id of ['gantry', 'orrery', 'harrow', 'quiet', 'saltmarsh', 'vespers']) addStop(game, id);
  aim(camera, 3726, 1152, 0.55);
}

/** Mid-survey at the shattered moon: pulses closing, the arc filling, the readout answering. */
function poseScan(game, camera) {
  flyAndSurvey(game, ['shoal', 'bell', 'tallow', 'kiln']);
  goTo(game, 'anvil');
  game.flash = null;
  for (const id of ['orrery', 'harrow']) addStop(game, id);
  until(game, () => game.scan && game.scan.progress > 0.62, 40, HOLD);
  const site = siteById('anvil');
  aim(camera, (game.ship.x + site.x) / 2 + 60, (game.ship.y + site.y) / 2, 1.05);
}

/** The end of it: the Lattice lit, three keys in hand, and the log the voyage made. */
function poseLattice(game, camera) {
  setMode(game, 'cruise');
  flyAndSurvey(game, ['shoal', 'bell', 'tallow', 'kiln', 'anvil', 'orrery', 'harrow', 'choir', 'quiet']);
  goTo(game, 'lattice');
  surveyNow(game, 'lattice');
  const site = siteById('lattice');
  aim(camera, (game.ship.x + site.x) / 2 + 30, (game.ship.y + site.y) / 2 + 20, 1.0);
  game.showReport = false;
}

const POSES = {
  cover: poseCover,
  route: poseRoute,
  scan: poseScan,
  lattice: poseLattice,
};

export const SHOT_NAMES = Object.keys(POSES);

/** Run a named pose. Returns the pose name, or null when the name is not one of ours. */
export function applyShot(game, camera, name) {
  const pose = POSES[name];
  if (!pose) return null;
  game.showHelp = false;
  game.message = null;
  pose(game, camera);
  return name;
}
