// The autopilot flies one leg at a time: burn up to the cruise speed, coast, then brake so the
// ship arrives at rest on the dock point. Its burn and its timing are the same profile the
// route card priced, so the card is a promise rather than a guess.

import { CONFIG } from './config.js';
import { applyThrust, coast } from './flight-physics.js';
import { spendFuel, spendSeconds } from './voyage.js';

/**
 * Create the flying state for one leg.
 * `leg` is what route-planner's priceLeg returned: target point, cruise speed, lane flag.
 */
export function beginLeg(leg) {
  return {
    to: leg.to,
    name: leg.name,
    targetX: leg.target.x,
    targetY: leg.target.y,
    speed: leg.speed,
    lane: leg.lane,
    // The price the route card promised, kept so the chart can label the leg in flight.
    fuel: leg.fuel,
    days: leg.days,
    braking: false,
    arrived: false,
    dry: false,
  };
}

/**
 * Advance the leg by dt. Bills fuel and days for whatever it burns.
 * Returns true while the leg is still being flown.
 */
export function flyLeg(game, dt) {
  const { ship, voyage } = game;
  const leg = game.leg;
  const dx = leg.targetX - ship.x;
  const dy = leg.targetY - ship.y;
  const remaining = Math.hypot(dx, dy);
  const ux = remaining > 1e-6 ? dx / remaining : 0;
  const uy = remaining > 1e-6 ? dy / remaining : 0;
  const along = ship.vx * ux + ship.vy * uy;
  const sideX = ship.vx - along * ux;
  const sideY = ship.vy - along * uy;

  if (remaining < 3 && Math.hypot(ship.vx, ship.vy) < 5) {
    // Arrived: pay for the last of the speed, then stop dead on the dock point.
    const laneFactor = leg.lane ? CONFIG.laneFuelFactor : 1;
    spendFuel(voyage, Math.hypot(ship.vx, ship.vy) * CONFIG.fuelPerAccel * voyage.tune * laneFactor);
    ship.x = leg.targetX;
    ship.y = leg.targetY;
    ship.vx = 0;
    ship.vy = 0;
    ship.thrust = 0;
    ship.burn = 0;
    leg.arrived = true;
    return false;
  }

  if (voyage.fuel <= 0) {
    leg.dry = true;
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    ship.thrust = 0;
    ship.burn = 0;
    spendSeconds(voyage, dt);
    return true;
  }

  const brakeDistance = (along * along) / (2 * CONFIG.accel);
  // Once the brake begins it stays on: a discrete step can leave the ship a hair outside the
  // braking curve, and re-burning there would cost fuel the route card never promised.
  if (remaining <= brakeDistance + 1) leg.braking = true;
  let ax = 0;
  let ay = 0;
  if (leg.braking) {
    // Brake: push against the velocity, hardest when the error is small.
    const speed = Math.hypot(ship.vx, ship.vy) || 1;
    const want = Math.min(CONFIG.accel, speed / dt);
    ax = (-ship.vx / speed) * want;
    ay = (-ship.vy / speed) * want;
  } else {
    // Burn along the leg, but never past the cruise speed, and trim the sideways drift.
    const room = Math.max(0, leg.speed - along);
    const want = Math.min(CONFIG.accel, room / dt);
    ax = ux * want - sideX / dt;
    ay = uy * want - sideY / dt;
  }

  const used = applyThrust(ship, ax, ay, dt, voyage.fuel);
  const burn = Math.hypot(used.ax, used.ay);
  if (burn < 1e-6) {
    // Nothing to push: the ship is at cruise speed and simply coasts.
    coast(ship, dt);
  }
  const laneFactor = leg.lane ? CONFIG.laneFuelFactor : 1;
  spendFuel(voyage, burn * dt * CONFIG.fuelPerAccel * voyage.tune * laneFactor);
  spendSeconds(voyage, dt);
  return true;
}
