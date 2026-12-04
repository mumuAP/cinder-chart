// The sky behind everything: a dark gradient, a few drifting nebulae and nine hundred stars.
// The layers sit at different depths, so the far ones slide slowly as the camera follows the
// ship and the sky reads as depth rather than as wallpaper.

import { CONFIG } from './config.js';
import { makeRandom } from './seeded-random.js';

const LAYER_W = 4600;
const LAYER_H = 2800;

let stars = null;
let clouds = null;

function build() {
  const rand = makeRandom(90210);
  stars = [];
  for (let i = 0; i < 950; i++) {
    const roll = rand.next();
    stars.push({
      x: rand.next() * LAYER_W,
      y: rand.next() * LAYER_H,
      size: roll < 0.04 ? 2.1 : roll < 0.28 ? 1.3 : 0.8,
      alpha: 0.22 + rand.next() * 0.72,
      depth: 0.16 + rand.next() * 0.44,
      phase: rand.next() * Math.PI * 2,
      tint: rand.pick(['#ffffff', '#cfe4ff', '#ffe9c9', '#bcd0ff', '#ffd9d0']),
    });
  }
  clouds = [];
  const tints = ['58,74,140', '96,52,120', '30,92,110', '118,68,48', '40,60,120', '70,40,96'];
  for (let i = 0; i < 18; i++) {
    clouds.push({
      x: rand.next() * LAYER_W,
      y: rand.next() * LAYER_H,
      radius: 420 + rand.next() * 780,
      tint: rand.pick(tints),
      alpha: 0.09 + rand.next() * 0.13,
      depth: 0.18 + rand.next() * 0.22,
    });
  }
}

function wrap(value, size) {
  return ((value % size) + size) % size;
}

/** Draw the sky for a camera at {x, y, zoom}. */
export function drawBackdrop(ctx, camera, width, height, time) {
  if (!stars) build();

  const base = ctx.createLinearGradient(0, 0, width, height);
  base.addColorStop(0, '#070b18');
  base.addColorStop(0.55, '#05070f');
  base.addColorStop(1, '#090612');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const cloud of clouds) {
    const sx = wrap(cloud.x - camera.x * cloud.depth + width / 2, LAYER_W);
    const sy = wrap(cloud.y - camera.y * cloud.depth + height / 2, LAYER_H);
    const r = cloud.radius * camera.zoom;
    if (sx - r > width || sy - r > height) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, `rgba(${cloud.tint},${cloud.alpha})`);
    g.addColorStop(0.55, `rgba(${cloud.tint},${cloud.alpha * 0.35})`);
    g.addColorStop(1, `rgba(${cloud.tint},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  }
  ctx.restore();

  for (const star of stars) {
    const sx = wrap(star.x - camera.x * star.depth + width / 2, LAYER_W);
    if (sx > width) continue;
    const sy = wrap(star.y - camera.y * star.depth + height / 2, LAYER_H);
    if (sy > height) continue;
    const twinkle = 0.78 + 0.22 * Math.sin(time * 1.7 + star.phase);
    ctx.globalAlpha = star.alpha * twinkle;
    ctx.fillStyle = star.tint;
    const s = star.size * (0.6 + 0.4 * camera.zoom);
    if (s > 1.6) {
      ctx.beginPath();
      ctx.arc(sx, sy, s * 0.7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(sx - s / 2, sy - s / 2, s, s);
    }
  }
  ctx.globalAlpha = 1;
}

/** A soft flare around the star, used by the chart view and the minimap. */
export function drawStarGlow(ctx, x, y, radius, zoom) {
  const r = radius * zoom;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 5.5);
  halo.addColorStop(0, 'rgba(255,214,150,0.5)');
  halo.addColorStop(0.25, 'rgba(255,170,90,0.2)');
  halo.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 5.5, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(x, y, 0, x, y, r);
  core.addColorStop(0, 'rgba(255,252,240,1)');
  core.addColorStop(0.7, 'rgba(255,224,160,0.95)');
  core.addColorStop(1, 'rgba(255,170,80,0.6)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
