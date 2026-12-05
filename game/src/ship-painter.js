// The survey ship: one silhouette you learn at a glance, a plume that shows the drive working,
// a vector that shows where the drift is carrying you, and a fading trail behind.

import { CONFIG } from './config.js';

const HULL = '#dfe8f2';
const HULL_SHADE = '#8d9db3';
const HULL_DARK = '#47546a';
const ACCENT = '#ff8a3c';

function drawPlume(ctx, power, time) {
  if (power <= 0.02) return;
  const flicker = 0.85 + 0.15 * Math.sin(time * 38);
  const length = (16 + 52 * power) * flicker;
  const width = 5 + 5 * power;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const flame = ctx.createLinearGradient(-24, 0, -24 - length, 0);
  flame.addColorStop(0, 'rgba(255,255,255,0.95)');
  flame.addColorStop(0.25, 'rgba(160,230,255,0.8)');
  flame.addColorStop(0.7, 'rgba(80,160,255,0.3)');
  flame.addColorStop(1, 'rgba(60,120,255,0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(-23, -width * 0.5);
  ctx.quadraticCurveTo(-24 - length * 0.5, -width, -24 - length, 0);
  ctx.quadraticCurveTo(-24 - length * 0.5, width, -23, width * 0.5);
  ctx.closePath();
  ctx.fill();
  const bloom = ctx.createRadialGradient(-26, 0, 0, -26, 0, 22 + 16 * power);
  bloom.addColorStop(0, 'rgba(180,235,255,0.55)');
  bloom.addColorStop(1, 'rgba(90,160,255,0)');
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(-26, 0, 22 + 16 * power, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The hull, drawn pointing along +x with the drive at the back. */
function drawHull(ctx, time) {
  ctx.lineJoin = 'round';

  ctx.fillStyle = HULL_DARK;
  ctx.beginPath();
  ctx.moveTo(-25, -5.5);
  ctx.lineTo(-19, -7);
  ctx.lineTo(-19, 7);
  ctx.lineTo(-25, 5.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = HULL_SHADE;
  ctx.beginPath();
  ctx.moveTo(-19, -8);
  ctx.lineTo(-8, -19);
  ctx.lineTo(-2, -17);
  ctx.lineTo(-10, -6);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-19, 8);
  ctx.lineTo(-8, 19);
  ctx.lineTo(-2, 17);
  ctx.lineTo(-10, 6);
  ctx.closePath();
  ctx.fill();

  const hull = ctx.createLinearGradient(0, -9, 0, 9);
  hull.addColorStop(0, HULL);
  hull.addColorStop(0.55, '#b9c6d6');
  hull.addColorStop(1, HULL_SHADE);
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(-19, -8.5);
  ctx.lineTo(6, -9);
  ctx.lineTo(20, -4);
  ctx.lineTo(20, 4);
  ctx.lineTo(6, 9);
  ctx.lineTo(-19, 8.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = ACCENT;
  ctx.fillRect(-13, -8.6, 5, 17.2);

  ctx.strokeStyle = HULL_DARK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(36, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(39, 0, 4.2, Math.PI * 0.55, Math.PI * 1.45, true);
  ctx.stroke();

  ctx.fillStyle = '#6fd3ff';
  ctx.beginPath();
  ctx.moveTo(8, -4.2);
  ctx.lineTo(15, -2);
  ctx.lineTo(15, 2);
  ctx.lineTo(8, 4.2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#39465a';
  ctx.fillRect(-19, -8.5, 3, 17);

  const blink = Math.sin(time * 5) > 0 ? 1 : 0.25;
  ctx.fillStyle = `rgba(255,90,70,${blink})`;
  ctx.beginPath();
  ctx.arc(-8, -19, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(90,255,150,${blink})`;
  ctx.beginPath();
  ctx.arc(-8, 19, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

/** The fading wake of the drive. `trail` is a list of {x, y, age} in world units. */
export function drawTrail(ctx, trail, toScreen, time) {
  if (trail.length < 2) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    const life = Math.max(0, 1 - b.age / CONFIG.trailSeconds);
    if (life <= 0) continue;
    const pa = toScreen(a.x, a.y);
    const pb = toScreen(b.x, b.y);
    ctx.strokeStyle = `rgba(120,200,255,${0.34 * life})`;
    ctx.lineWidth = 1 + 2.4 * life;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
  }
  ctx.restore();
}

/** The ship itself, at a screen position. `power` is 0..1 of full drive. */
export function drawShip(ctx, x, y, heading, power, time, scale = 1.25) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const halo = ctx.createRadialGradient(0, 0, 6, 0, 0, 40);
  halo.addColorStop(0, 'rgba(120,200,255,0.22)');
  halo.addColorStop(1, 'rgba(120,200,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.rotate(heading);
  drawPlume(ctx, power, time);
  drawHull(ctx, time);
  ctx.restore();
  ctx.restore();
}

/** The velocity vector: an arrow out of the ship showing where the drift is taking it. */
export function drawVelocityVector(ctx, x, y, vx, vy, time, view = { k: 1, poster: false }) {
  const speed = Math.hypot(vx, vy);
  if (speed < 1.5) return null;
  const { k, poster } = view;
  const ux = vx / speed;
  const uy = vy / speed;
  const length = Math.min(120, 22 + speed * 2.2) * (poster ? 1.5 : 1);
  const x1 = x + ux * length;
  const y1 = y + uy * length;
  ctx.save();
  ctx.strokeStyle = 'rgba(110,230,255,0.85)';
  ctx.fillStyle = 'rgba(110,230,255,0.9)';
  ctx.lineWidth = (poster ? 2.4 : 1.6) * k;
  ctx.setLineDash([5 * k, 4 * k]);
  ctx.lineDashOffset = -time * 22;
  ctx.beginPath();
  ctx.moveTo(x + ux * 26 * k, y + uy * 26 * k);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(x1 + ux * 7 * k, y1 + uy * 7 * k);
  ctx.lineTo(x1 - uy * 4.5 * k, y1 - ux * 4.5 * k);
  ctx.lineTo(x1 + uy * 4.5 * k, y1 + ux * 4.5 * k);
  ctx.closePath();
  ctx.fill();
  ctx.font = `600 ${Math.round((poster ? 18 : 11) * k)}px Consolas, "Courier New", monospace`;
  ctx.textAlign = 'left';
  const label = `${Math.round(speed)} u/s`;
  const labelW = ctx.measureText(label).width;
  const labelH = (poster ? 22 : 13) * k;
  ctx.fillText(label, x1 + 9 * k, y1 - 6 * k);
  ctx.restore();
  return { x: x1 + 9 * k, y: y1 - 6 * k - labelH * 0.8, w: labelW, h: labelH };
}

/** Full drive power as a 0..1 figure for the plume. */
export function plumePower(ship) {
  return Math.min(1, ship.burn / CONFIG.accel);
}
