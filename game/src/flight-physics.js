// The ship: a body with a position, a velocity and a heading, pushed around by thrust and
// otherwise left alone. There is no drag out here, so a ship that lets go of the drive keeps
// its velocity vector until something stops it.

import { CONFIG } from './config.js';

export function createShip(x, y) {
  return { x, y, vx: 0, vy: 0, heading: 0, thrust: 0, atSite: null, burn: 0 };
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/**
 * Push the ship for one step. `ax`,`ay` is the wanted acceleration (world units per second
 * squared); it is clamped to the drive's limit and to whatever fuel is left.
 * Returns the acceleration actually applied, so the caller can bill the fuel for it.
 */
export function applyThrust(ship, ax, ay, dt, fuelLeft) {
  const wanted = Math.hypot(ax, ay);
  if (wanted < 1e-6 || fuelLeft <= 0) {
    ship.thrust = 0;
    ship.burn = 0;
    return { ax: 0, ay: 0 };
  }
  const scale = Math.min(1, CONFIG.accel / wanted);
  const ux = ax * scale;
  const uy = ay * scale;
  ship.vx += ux * dt;
  ship.vy += uy * dt;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.speedLimit) {
    ship.vx = (ship.vx / speed) * CONFIG.speedLimit;
    ship.vy = (ship.vy / speed) * CONFIG.speedLimit;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.thrust = Math.hypot(ux, uy);
  ship.burn = ship.thrust;
  if (ship.thrust > 0.5) ship.heading = Math.atan2(uy, ux);
  return { ax: ux, ay: uy };
}

/** Coast for one step: no thrust, velocity unchanged. */
export function coast(ship, dt) {
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.thrust = 0;
  ship.burn = 0;
}

/** Kill the velocity with a retro burn. Returns the acceleration used. */
export function brakeVector(ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < 0.05) return { ax: 0, ay: 0 };
  return { ax: (-ship.vx / speed) * CONFIG.accel, ay: (-ship.vy / speed) * CONFIG.accel };
}
