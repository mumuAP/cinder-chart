// Paints every body on the chart once, into its own sprite, and keeps it. Spheres are shaded
// per pixel from the direction of the star, so the terminator on each world points back at the
// sun and the outer system is visibly dimmer than the inner one. Structures (the station, the
// wrecks, the Lattice) are drawn as line work.

import { CONFIG } from './config.js';
import { makeNoise, makeRandom } from './seeded-random.js';

const SPHERICAL = new Set(['ice', 'giant', 'lava', 'ocean', 'icegiant']);

const PALETTES = {
  ice: { a: [188, 222, 240], b: [104, 150, 186], c: [242, 252, 255], glow: [150, 210, 255] },
  giant: { a: [228, 200, 156], b: [164, 122, 86], c: [248, 232, 204], glow: [255, 210, 150] },
  lava: { a: [62, 28, 24], b: [24, 11, 12], c: [255, 140, 48], glow: [255, 110, 50] },
  ocean: { a: [30, 82, 146], b: [10, 40, 92], c: [236, 246, 255], glow: [110, 180, 255] },
  icegiant: { a: [128, 216, 228], b: [52, 124, 156], c: [206, 246, 252], glow: [120, 230, 240] },
};

const sprites = new Map();
const scratch = [0, 0, 0, 0];

function hashId(id) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Unit vector toward the star, plus how much of its light is left at this distance. */
export function lightFor(site) {
  const dx = CONFIG.star.x - site.x;
  const dy = CONFIG.star.y - site.y;
  const d = Math.hypot(dx, dy) || 1;
  const lz = 0.5;
  const n = Math.hypot(dx / d, dy / d, lz);
  return {
    x: dx / d / n,
    y: dy / d / n,
    z: lz / n,
    falloff: Math.max(0.46, Math.min(1, 1.22 - d / 6800)),
  };
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function shadeSphere(kind, lat, lon, noise, pal) {
  const P = 24;
  let r;
  let g;
  let b;
  let glow = 0;
  if (kind === 'ice') {
    const body = noise.fbm(lon * P, lat * 3.2, 4);
    const crack = Math.abs(noise.fbm(lon * P * 2 + 5, lat * 6, 3) - 0.5);
    const t = Math.min(1, Math.max(0, (body - 0.32) * 2.2));
    r = mix(pal.b[0], pal.a[0], t);
    g = mix(pal.b[1], pal.a[1], t);
    b = mix(pal.b[2], pal.a[2], t);
    if (crack < 0.028) {
      r *= 0.55;
      g *= 0.62;
      b *= 0.74;
    }
    const cap = Math.max(0, Math.abs(lat) - 0.62) * 2.6;
    if (cap > 0) {
      r = mix(r, pal.c[0], Math.min(1, cap));
      g = mix(g, pal.c[1], Math.min(1, cap));
      b = mix(b, pal.c[2], Math.min(1, cap));
    }
  } else if (kind === 'giant') {
    const warp = noise.fbm(lon * P, lat * 2.4, 4);
    const band = Math.sin(lat * 11 + warp * 5.5) * 0.5 + 0.5;
    const fine = noise.fbm(lon * P * 2, lat * 9, 3);
    const t = Math.min(1, Math.max(0, band * 0.78 + fine * 0.34 - 0.06));
    r = mix(pal.b[0], pal.a[0], t);
    g = mix(pal.b[1], pal.a[1], t);
    b = mix(pal.b[2], pal.a[2], t);
    const dLat = (lat + 0.22) * 4.6;
    const dLon = (lon - 0.31) * 9;
    const spot = Math.max(0, 1 - Math.hypot(dLat, dLon));
    if (spot > 0) {
      r = mix(r, pal.c[0], spot * 0.85);
      g = mix(g, pal.c[1], spot * 0.85);
      b = mix(b, pal.c[2], spot * 0.85);
    }
  } else if (kind === 'icegiant') {
    const warp = noise.fbm(lon * P, lat * 2, 3);
    const band = Math.sin(lat * 6 + warp * 3) * 0.5 + 0.5;
    const t = Math.min(1, Math.max(0, band * 0.7 + warp * 0.4));
    r = mix(pal.b[0], pal.a[0], t);
    g = mix(pal.b[1], pal.a[1], t);
    b = mix(pal.b[2], pal.a[2], t);
    const cap = Math.max(0, Math.abs(lat) - 0.7) * 3;
    if (cap > 0) {
      r = mix(r, pal.c[0], Math.min(1, cap));
      g = mix(g, pal.c[1], Math.min(1, cap));
      b = mix(b, pal.c[2], Math.min(1, cap));
    }
  } else if (kind === 'lava') {
    const crust = noise.fbm(lon * P, lat * 4, 4);
    const seam = Math.abs(noise.fbm(lon * P * 1.6 + 3, lat * 6, 4) - 0.5);
    const t = Math.min(1, Math.max(0, (crust - 0.3) * 2.4));
    r = mix(pal.b[0], pal.a[0], t);
    g = mix(pal.b[1], pal.a[1], t);
    b = mix(pal.b[2], pal.a[2], t);
    if (seam < 0.06) {
      glow = Math.min(1, (0.06 - seam) / 0.06) * 1.15;
      r = mix(r, pal.c[0], glow);
      g = mix(g, pal.c[1], glow);
      b = mix(b, pal.c[2], glow);
    }
  } else {
    const land = noise.fbm(lon * P, lat * 3.4, 4);
    const cloud = noise.fbm(lon * P * 1.4 + 9, lat * 5.5, 4);
    const t = Math.min(1, Math.max(0, (land - 0.34) * 2.6));
    r = mix(pal.b[0], pal.a[0], t);
    g = mix(pal.b[1], pal.a[1], t);
    b = mix(pal.b[2], pal.a[2], t);
    if (land > 0.6) {
      r = mix(r, 96, 0.5);
      g = mix(g, 168, 0.5);
      b = mix(b, 172, 0.5);
    }
    if (cloud > 0.56) {
      const k = Math.min(1, (cloud - 0.56) * 5);
      r = mix(r, pal.c[0], k);
      g = mix(g, pal.c[1], k);
      b = mix(b, pal.c[2], k);
    }
  }
  scratch[0] = r;
  scratch[1] = g;
  scratch[2] = b;
  scratch[3] = glow;
  return scratch;
}

function paintSphere(ctx, site, half, light) {
  const R = site.radius;
  const size = half * 2;
  const image = ctx.createImageData(size, size);
  const data = image.data;
  const pal = PALETTES[site.kind];
  const noise = makeNoise(hashId(site.id), 24);
  const tilt = 0.36;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  for (let py = 0; py < size; py++) {
    const ny = (py + 0.5 - half) / R;
    for (let px = 0; px < size; px++) {
      const nx = (px + 0.5 - half) / R;
      const r2 = nx * nx + ny * ny;
      if (r2 >= 1) continue;
      const nz = Math.sqrt(1 - r2);
      const lat = ny * ct - nz * st;
      const lon = Math.atan2(nx, nz * ct + ny * st) / (2 * Math.PI) + 0.5;
      const c = shadeSphere(site.kind, lat, lon, noise, pal);
      const lam = Math.max(0, nx * light.x + ny * light.y + nz * light.z);
      const rim = Math.pow(1 - nz, 2.4);
      const k = (0.05 + 0.95 * lam) * light.falloff * (1 - 0.3 * rim);
      let r = c[0] * k;
      let g = c[1] * k;
      let b = c[2] * k;
      if (c[3] > 0) {
        r = Math.max(r, c[0] * c[3]);
        g = Math.max(g, c[1] * c[3]);
        b = Math.max(b, c[2] * c[3]);
      }
      const i = (py * size + px) * 4;
      const edge = Math.min(1, (1 - Math.sqrt(r2)) * R);
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255 * edge;
    }
  }
  ctx.putImageData(image, 0, 0);
}

function rockPath(ctx, x, y, r, rand, sides) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const rr = r * (0.68 + rand.next() * 0.5);
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function paintRock(ctx, x, y, r, rand, light) {
  rockPath(ctx, x, y, r, rand, 7 + Math.floor(rand.next() * 3));
  const g = ctx.createLinearGradient(x - light.x * r, y - light.y * r, x + light.x * r, y + light.y * r);
  g.addColorStop(0, '#b3a695');
  g.addColorStop(0.5, '#665a51');
  g.addColorStop(1, '#1d1815');
  ctx.fillStyle = g;
  ctx.fill();
}

function paintStructure(ctx, site, half, light) {
  const rand = makeRandom(hashId(site.id) ^ 0x51ed);
  const cx = half;
  const cy = half;
  const R = site.radius;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (site.kind === 'asteroids') {
    for (let i = 0; i < 22; i++) {
      const a = rand.next() * Math.PI * 2;
      const d = Math.sqrt(rand.next()) * R * 0.95;
      paintRock(ctx, Math.cos(a) * d, Math.sin(a) * d, 5 + rand.next() * 13, rand, light);
    }
  } else if (site.kind === 'debris') {
    const g = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 1.05);
    g.addColorStop(0, 'rgba(210,170,130,0.20)');
    g.addColorStop(1, 'rgba(210,170,130,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.05, 0, Math.PI * 2);
    ctx.fill();
    paintRock(ctx, -R * 0.12, R * 0.05, R * 0.62, rand, light);
    paintRock(ctx, R * 0.42, -R * 0.3, R * 0.26, rand, light);
    for (let i = 0; i < 20; i++) {
      const a = rand.next() * Math.PI * 2;
      const d = (0.55 + rand.next() * 0.5) * R;
      paintRock(ctx, Math.cos(a) * d, Math.sin(a) * d * 0.7, 3 + rand.next() * 10, rand, light);
    }
  } else if (site.kind === 'comet') {
    const away = Math.atan2(-light.y, -light.x);
    ctx.save();
    ctx.rotate(away);
    const tail = ctx.createLinearGradient(0, 0, R * 4.2, 0);
    tail.addColorStop(0, 'rgba(170,230,255,0.55)');
    tail.addColorStop(0.4, 'rgba(120,190,255,0.18)');
    tail.addColorStop(1, 'rgba(120,190,255,0)');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(0, -R * 0.42);
    ctx.quadraticCurveTo(R * 2.2, -R * 0.9, R * 4.2, 0);
    ctx.quadraticCurveTo(R * 2.2, R * 0.9, 0, R * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    const coma = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 1.1);
    coma.addColorStop(0, 'rgba(235,250,255,0.95)');
    coma.addColorStop(0.25, 'rgba(160,225,255,0.5)');
    coma.addColorStop(1, 'rgba(120,190,255,0)');
    ctx.fillStyle = coma;
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.1, 0, Math.PI * 2);
    ctx.fill();
    paintRock(ctx, 0, 0, R * 0.42, rand, light);
  } else if (site.kind === 'station') {
    ctx.strokeStyle = '#8fa3b8';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * R * 0.28, Math.sin(a) * R * 0.28);
      ctx.lineTo(Math.cos(a) * R * 0.98, Math.sin(a) * R * 0.98);
      ctx.stroke();
    }
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#c9d6e4';
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#6f8196';
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#1b3a5e';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(R * 0.76, -R * 0.2, R * 0.34, R * 0.4);
      ctx.strokeStyle = '#4f86c6';
      ctx.lineWidth = 1;
      ctx.strokeRect(R * 0.76, -R * 0.2, R * 0.34, R * 0.4);
      ctx.restore();
    }
    const hub = ctx.createRadialGradient(-R * 0.1, -R * 0.1, 1, 0, 0, R * 0.34);
    hub.addColorStop(0, '#f2f6fb');
    hub.addColorStop(1, '#55657a');
    ctx.fillStyle = hub;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.arc(R * 0.72, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'wreck') {
    ctx.strokeStyle = '#7c8794';
    ctx.lineWidth = 3;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-R * 0.95, i * R * 0.24);
      ctx.lineTo(R * 0.95, i * R * 0.24);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i * R * 0.27, -R * 0.78);
      ctx.lineTo(i * R * 0.27, R * 0.78);
      ctx.stroke();
    }
    ctx.strokeStyle = '#d8dee6';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-R * 0.95, -R * 0.78);
    ctx.lineTo(R * 0.95, -R * 0.78);
    ctx.moveTo(-R * 0.95, R * 0.78);
    ctx.lineTo(R * 0.95, R * 0.78);
    ctx.stroke();
    ctx.fillStyle = '#3a4450';
    ctx.beginPath();
    ctx.moveTo(-R * 0.6, -R * 0.36);
    ctx.lineTo(R * 0.3, -R * 0.36);
    ctx.lineTo(R * 0.55, 0);
    ctx.lineTo(R * 0.3, R * 0.36);
    ctx.lineTo(-R * 0.6, R * 0.36);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#9fb0c4';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(-R * 0.4, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'orrery') {
    ctx.strokeStyle = '#b79a63';
    for (let i = 0; i < 4; i++) {
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, R * (0.3 + i * 0.2), 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const a = 0.7 + i * 1.9;
      const rr = R * (0.3 + i * 0.2);
      const g = ctx.createRadialGradient(Math.cos(a) * rr - 2, Math.sin(a) * rr - 2, 0.5, Math.cos(a) * rr, Math.sin(a) * rr, R * 0.13);
      g.addColorStop(0, '#fff4d8');
      g.addColorStop(1, '#8b6f3d');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, R * 0.11, 0, Math.PI * 2);
      ctx.fill();
    }
    const core = ctx.createRadialGradient(-3, -3, 1, 0, 0, R * 0.2);
    core.addColorStop(0, '#fff0c0');
    core.addColorStop(1, '#a8642a');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.19, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'choir') {
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
      const x1 = Math.cos(a) * R * 0.96;
      const y1 = Math.sin(a) * R * 0.96;
      ctx.strokeStyle = '#d9e6f2';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * R * 0.18, Math.sin(a) * R * 0.18);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      const tip = ctx.createRadialGradient(x1, y1, 0, x1, y1, R * 0.26);
      tip.addColorStop(0, 'rgba(190,240,255,0.95)');
      tip.addColorStop(1, 'rgba(120,200,255,0)');
      ctx.fillStyle = tip;
      ctx.beginPath();
      ctx.arc(x1, y1, R * 0.26, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#0a0d14';
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6fb8e0';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (site.kind === 'array') {
    ctx.strokeStyle = '#6d7c8c';
    ctx.lineWidth = 2;
    ctx.strokeRect(-R * 0.92, -R * 0.66, R * 1.84, R * 1.32);
    for (let ix = 0; ix < 4; ix++) {
      for (let iy = 0; iy < 3; iy++) {
        const x = -R * 0.72 + ix * R * 0.48;
        const y = -R * 0.44 + iy * R * 0.44;
        ctx.strokeStyle = '#cfd8e2';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, R * 0.15, Math.PI * 0.1, Math.PI * 0.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - R * 0.16);
        ctx.stroke();
      }
    }
  } else if (site.kind === 'lattice') {
    const nodes = [];
    const rings = 4;
    for (let ring = 1; ring <= rings; ring++) {
      const count = ring * 6;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + ring * 0.2;
        nodes.push({ x: Math.cos(a) * R * (ring / rings), y: Math.sin(a) * R * (ring / rings), ring });
      }
    }
    ctx.strokeStyle = 'rgba(130,220,255,0.5)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
        if (d < R * 0.34) {
          ctx.beginPath();
          ctx.moveTo(nodes[i].x, nodes[i].y);
          ctx.lineTo(nodes[j].x, nodes[j].y);
          ctx.stroke();
        }
      }
    }
    for (const node of nodes) {
      const g = ctx.createRadialGradient(node.x, node.y, 0, node.x, node.y, 9);
      g.addColorStop(0, 'rgba(220,250,255,0.95)');
      g.addColorStop(1, 'rgba(110,200,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(node.x, node.y, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    const heart = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.36);
    heart.addColorStop(0, 'rgba(255,255,255,0.95)');
    heart.addColorStop(0.4, 'rgba(160,230,255,0.5)');
    heart.addColorStop(1, 'rgba(110,200,255,0)');
    ctx.fillStyle = heart;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.36, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The cached sprite for a site: { canvas, half } where half is the sprite's half-size in pixels. */
export function bodySprite(site) {
  let sprite = sprites.get(site.id);
  if (sprite) return sprite;
  const pad = SPHERICAL.has(site.kind) ? 6 : Math.ceil(site.radius * 0.5) + 8;
  const half = Math.ceil(site.radius + pad);
  const canvas = document.createElement('canvas');
  canvas.width = half * 2;
  canvas.height = half * 2;
  const ctx = canvas.getContext('2d');
  const light = lightFor(site);
  if (SPHERICAL.has(site.kind)) paintSphere(ctx, site, half, light);
  else paintStructure(ctx, site, half, light);
  sprite = { canvas, half };
  sprites.set(site.id, sprite);
  return sprite;
}

/** The soft halo of air or dust around a body, drawn additively under it. */
export function drawAtmosphere(ctx, site, x, y) {
  const pal = PALETTES[site.kind];
  const glow = pal ? pal.glow : [150, 200, 255];
  const r0 = site.radius * 0.96;
  const r1 = site.radius * 1.32;
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  g.addColorStop(0, `rgba(${glow[0]},${glow[1]},${glow[2]},0.42)`);
  g.addColorStop(0.45, `rgba(${glow[0]},${glow[1]},${glow[2]},0.12)`);
  g.addColorStop(1, `rgba(${glow[0]},${glow[1]},${glow[2]},0)`);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A ring system, drawn in two passes so the near half can sit in front of the planet. */
export function drawRings(ctx, site, x, y, front) {
  if (!site.rings) return;
  const { inner, outer, tilt, hue } = site.rings;
  const R = site.radius;
  const cold = hue === 'cold';
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.beginPath();
  if (front) ctx.rect(-R * 4, 0, R * 8, R * 4);
  else ctx.rect(-R * 4, -R * 4, R * 8, R * 4);
  ctx.clip();
  ctx.scale(1, 0.3);
  const g = ctx.createRadialGradient(0, 0, R * inner, 0, 0, R * outer);
  const c = cold ? '190,236,250' : '238,214,176';
  g.addColorStop(0, `rgba(${c},0)`);
  g.addColorStop(0.08, `rgba(${c},0.55)`);
  g.addColorStop(0.3, `rgba(${c},0.28)`);
  g.addColorStop(0.42, `rgba(${c},0.62)`);
  g.addColorStop(0.58, `rgba(${c},0.2)`);
  g.addColorStop(0.76, `rgba(${c},0.5)`);
  g.addColorStop(1, `rgba(${c},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, R * outer, 0, Math.PI * 2);
  ctx.arc(0, 0, R * inner, 0, Math.PI * 2, true);
  ctx.fill();
  ctx.restore();
}
