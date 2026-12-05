// Every tunable number of the voyage lives here, so the rules modules and the balance tool
// read exactly the same figures and the route card can never disagree with the flight.

export const CONFIG = {
  world: { width: 5600, height: 3200 },

  // The star the chart is drawn around. Bodies are lit from it, and the light falls off with distance.
  star: { x: 150, y: 1500, radius: 150 },

  start: 'station',

  // Time: a survey day is this many seconds of flight. Days are spent by flying, not by waiting.
  daySeconds: 2.5,
  daysAtLaunch: 120,

  // Fuel: burning costs fuelPerAccel per unit of speed gained. Reaching a cruise speed v and
  // stopping again therefore costs exactly 2 * fuelPerAccel * v, whatever the distance.
  tank: 120,
  fuelPerAccel: 0.4,
  accel: 70,
  speedLimit: 70,

  // The three cruise settings the route card prices.
  modes: [
    { id: 'drift', label: 'DRIFT', speed: 16 },
    { id: 'cruise', label: 'CRUISE', speed: 28 },
    { id: 'burn', label: 'BURN', speed: 44 },
  ],

  // Survey: hold the scan while the ship sits inside a site's range.
  scanSeconds: 2.4,
  scanRange: 95,
  dockGap: 55,

  // How long the wake of the drive stays on the chart. Long enough that a coasting ship still
  // shows the line it came along.
  trailSeconds: 5,

  // What a discovered current does to the leg it runs along: the same burn carries you further
  // (less fuel) and the stream itself adds to your speed (fewer days).
  laneFuelFactor: 0.55,
  laneSpeedFactor: 1.18,

  // Calling the tug is the way out of a dry tank: it costs days and leaves a part tank.
  tugDays: 12,
  tugFuelFraction: 0.45,

  // The voyage ends when the Lattice answers, or when the days run out.
  keysNeeded: 3,
};

export function modeById(id) {
  return CONFIG.modes.find((m) => m.id === id) ?? CONFIG.modes[1];
}
