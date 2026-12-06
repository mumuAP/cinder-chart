// The chart view: the camera that follows the ship, and everything drawn in world space — the
// star, the bodies, the currents, the planned route, the site markers and the ship itself.

import { CONFIG } from './config.js';
import { siteById } from './chart-data.js';
import { bodySprite, drawAtmosphere, drawRings } from './planet-painter.js';
import { drawBackdrop, drawStarGlow } from './starfield.js';
import { drawShip, drawTrail, drawVelocityVector, plumePower } from './ship-painter.js';
import { drawScanOverlay } from './scan-overlay.js';
import { visibleSites } from './voyage.js';
import { posterLayout, posterScale } from './poster-hud.js';
import { claim, clampIntoFree, firstClear } from './label-placement.js';

const ROUTE = '#ff9a4d';
const CURRENT = '#59f0c0';
const SANS = '"Segoe UI", system-ui, sans-serif';
const MONO = 'Consolas, "Courier New", monospace';

export function createCamera() {
  return { x: 0, y: 0, zoom: 0.85, panX: 0, panY: 0 };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/** Dragging the chart slides the view; the pan is remembered until the ship moves again. */
export function panCamera(camera, dxScreen, dyScreen) {
  camera.panX -= dxScreen / camera.zoom;
  camera.panY -= dyScreen / camera.zoom;
}

export function recentreCamera(camera) {
  camera.panX = 0;
  camera.panY = 0;
}

export function updateCamera(camera, ship, dt, width, height) {
  if (Math.hypot(ship.vx, ship.vy) > 1) recentreCamera(camera);
  const k = 1 - Math.exp(-dt * 3.4);
  camera.x += (ship.x + camera.panX - camera.x) * k;
  camera.y += (ship.y + camera.panY - camera.y) * k;
  const halfW = width / 2 / camera.zoom;
  const halfH = height / 2 / camera.zoom;
  camera.x = clamp(camera.x, halfW - 900, CONFIG.world.width - halfW + 900);
  camera.y = clamp(camera.y, halfH - 700, CONFIG.world.height - halfH + 700);
}

export function makeProjector(camera, width, height) {
  return (wx, wy) => ({
    x: (wx - camera.x) * camera.zoom + width / 2,
    y: (wy - camera.y) * camera.zoom + height / 2,
  });
}

function edgePoint(from, to, gap) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const d = Math.hypot(dx, dy) || 1;
  return { x: from.x + (dx / d) * (from.radius + gap), y: from.y + (dy / d) * (gap + from.radius) };
}

function drawStar(ctx, toScreen, camera) {
  const p = toScreen(CONFIG.star.x, CONFIG.star.y);
  drawStarGlow(ctx, p.x, p.y, CONFIG.star.radius, camera.zoom);
}

// --- Label placement -------------------------------------------------------------------------
// Every word drawn over the chart claims a rectangle in view.taken; see label-placement.js.

function drawCurrents(ctx, game, toScreen, camera, time, view) {
  const { k, poster } = view;
  for (const lane of game.voyage.lanes) {
    const from = siteById(lane.from);
    const to = siteById(lane.to);
    const fromEdge = edgePoint(from, to, 16);
    const toEdge = edgePoint(to, from, 16);
    const a = toScreen(fromEdge.x, fromEdge.y);
    const b = toScreen(toEdge.x, toEdge.y);
    ctx.save();
    ctx.strokeStyle = CURRENT;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = (poster ? 3.4 : 2.2) * k;
    ctx.setLineDash([12 * k, 9 * k]);
    ctx.lineDashOffset = -time * 34;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    for (let i = 1; i <= 3; i++) {
      const t = i / 4;
      const x = a.x + dx * t;
      const y = a.y + dy * t;
      ctx.beginPath();
      ctx.moveTo(x + (dx / len) * 8 * k, y + (dy / len) * 8 * k);
      ctx.lineTo(x - (dy / len) * 5 * k, y + (dx / len) * 5 * k);
      ctx.lineTo(x + (dy / len) * 5 * k, y - (dx / len) * 5 * k);
      ctx.closePath();
      ctx.fillStyle = CURRENT;
      ctx.fill();
    }
    ctx.restore();
  }
}

/** The saving a current gives, written along the lane once the chart is otherwise settled. */
function drawCurrentLabels(ctx, game, toScreen, view) {
  const { k, poster, free, taken } = view;
  if (!poster) return;
  const label = `CURRENT  -${Math.round((1 - CONFIG.laneFuelFactor) * 100)}% FUEL`;
  ctx.save();
  ctx.font = `700 ${Math.round(18 * k)}px ${SANS}`;
  const boxW = ctx.measureText(label).width + 18 * k;
  const boxH = 28 * k;
  ctx.textAlign = 'center';
  for (const lane of game.voyage.lanes) {
    const from = siteById(lane.from);
    const to = siteById(lane.to);
    const a = toScreen(edgePoint(from, to, 16).x, edgePoint(from, to, 16).y);
    const b = toScreen(edgePoint(to, from, 16).x, edgePoint(to, from, 16).y);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const candidates = [];
    for (const t of [0.5, 0.32, 0.68]) {
      for (const off of [34, -34, 62, -62]) {
        const cx = a.x + dx * t + nx * off * k;
        const cy = a.y + dy * t + ny * off * k;
        candidates.push({ x: cx - boxW / 2, y: cy - boxH / 2, w: boxW, h: boxH });
      }
    }
    const spot = firstClear(candidates, free, taken, 6 * k);
    if (!spot) continue;
    claim(view, spot);
    ctx.fillStyle = 'rgba(4,10,16,0.9)';
    ctx.beginPath();
    ctx.roundRect(spot.x, spot.y, spot.w, spot.h, 7 * k);
    ctx.fill();
    ctx.fillStyle = CURRENT;
    ctx.fillText(label, spot.x + spot.w / 2, spot.y + spot.h / 2 + 6 * k);
  }
  ctx.restore();
}

/** The price of one leg, printed beside the leg so a plan can be read off the chart. */
function drawLegTag(ctx, seg, view) {
  const { k, poster, free, taken } = view;
  const leg = seg.leg;
  if (typeof leg.fuel !== 'number' || typeof leg.days !== 'number') return;
  const bad = leg.dry || leg.late;
  const text = `${seg.index} · ${leg.fuel.toFixed(1)} FUEL · ${leg.days.toFixed(1)} d`;
  ctx.save();
  ctx.font = `700 ${Math.round((poster ? 22 : 13) * k)}px ${MONO}`;
  const padX = (poster ? 14 : 7) * k;
  const w = ctx.measureText(text).width + padX * 2;
  const h = (poster ? 36 : 21) * k;
  const dx = seg.to.x - seg.from.x;
  const dy = seg.to.y - seg.from.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const first = seg.index % 2 === 0 ? -1 : 1;
  const candidates = [];
  for (const t of [0.5, 0.36, 0.64, 0.26, 0.74]) {
    for (const off of [30, 54, 80]) {
      for (const side of [first, -first]) {
        const cx = seg.from.x + dx * t + nx * off * k * side;
        const cy = seg.from.y + dy * t + ny * off * k * side;
        candidates.push({ x: cx - w / 2, y: cy - h / 2, w, h });
      }
    }
  }
  let spot = poster ? firstClear(candidates, free, taken, 6 * k) : null;
  if (!spot) {
    // Nothing clean: keep the price on the chart anyway, clamped into the clear band.
    spot = poster ? clampIntoFree(candidates[0], free, 6 * k) : candidates[0];
  }
  claim(view, spot);
  ctx.fillStyle = 'rgba(6,11,20,0.96)';
  ctx.strokeStyle = bad ? '#ff5a4d' : leg.lane ? CURRENT : ROUTE;
  ctx.lineWidth = Math.max(1, (poster ? 2.2 : 1.2) * k);
  ctx.beginPath();
  ctx.roundRect(spot.x, spot.y, w, h, (poster ? 8 : 5) * k);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = bad ? '#ff8a7d' : leg.lane ? '#8dffd0' : '#ffd9b8';
  ctx.fillText(text, spot.x + padX, spot.y + h / 2 + 1);
  ctx.restore();
}

function drawRoute(ctx, game, toScreen, camera, view) {
  const { k, poster } = view;
  const plan = game.plan;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const points = [toScreen(game.ship.x, game.ship.y)];
  const segments = [];
  if (game.leg) {
    const p = toScreen(game.leg.targetX, game.leg.targetY);
    segments.push({ from: points[0], to: p, leg: game.leg });
    points.push(p);
  }
  for (const leg of plan.legs) {
    const p = toScreen(leg.target.x, leg.target.y);
    segments.push({ from: points[points.length - 1], to: p, leg });
    points.push(p);
  }
  segments.forEach((seg, i) => {
    seg.index = i + 1;
  });
  if (points.length > 1) {
    ctx.strokeStyle = 'rgba(255,154,77,0.28)';
    ctx.lineWidth = (poster ? 11 : 7) * k;
    ctx.beginPath();
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.strokeStyle = ROUTE;
    ctx.lineWidth = (poster ? 3.4 : 2) * k;
    ctx.setLineDash([9 * k, 6 * k]);
    ctx.beginPath();
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const seg of segments) {
    const p = seg.to;
    const bad = seg.leg.dry || seg.leg.late;
    const r = (poster ? 17 : 11) * k;
    ctx.fillStyle = bad ? '#ff5a4d' : ROUTE;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#140a04';
    ctx.font = `700 ${Math.round((poster ? 19 : 12) * k)}px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(seg.index), p.x, p.y + 0.5);
    claim(view, { x: p.x - r, y: p.y - r, w: r * 2, h: r * 2 });
  }
  ctx.restore();
  return segments;
}

/** The leg tags go on last, over the bodies and their names, so a price is never hidden. */
function drawLegTags(ctx, segments, view) {
  for (const seg of segments) drawLegTag(ctx, seg, view);
}

function drawBodies(ctx, game, toScreen, camera) {
  const zoom = camera.zoom;
  const sites = visibleSites(game.voyage).slice().sort((a, b) => b.radius - a.radius);
  for (const site of sites) {
    const p = toScreen(site.x, site.y);
    if (p.x < -400 || p.y < -400 || p.x > ctx.canvas.width + 400 || p.y > ctx.canvas.height + 400) continue;
    if (site.radius > 0) drawAtmosphere(ctx, site, p.x, p.y);
    drawRings(ctx, site, p.x, p.y, false);
    const sprite = bodySprite(site);
    const size = sprite.half * 2 * zoom;
    ctx.drawImage(sprite.canvas, p.x - size / 2, p.y - size / 2, size, size);
    drawRings(ctx, site, p.x, p.y, true);
  }
}

function statusLine(voyage, site) {
  const parts = [];
  if (voyage.surveyed.includes(site.id)) parts.push('SURVEYED');
  else if (site.key) parts.push(`KEY ${site.key} OF 3`);
  else if (site.data > 0) parts.push(`${Math.round(site.data * voyage.dataScale)} DATA`);
  if (voyage.depots.includes(site.id)) parts.push('DEPOT');
  return parts.join('  ·  ');
}

function drawSiteMarkers(ctx, game, toScreen, camera, time, hoverId, view) {
  const { voyage } = game;
  const { k, poster, free, taken } = view;
  const zoom = camera.zoom;
  const nameSize = Math.round((poster ? 22 : 13) * k);
  const statusSize = Math.round((poster ? 18 : 10) * k);
  const padX = (poster ? 22 : 18) * k;
  const gap = (poster ? 16 : 16) * k;
  const boxH = nameSize + statusSize + (poster ? 14 : 10) * k;
  ctx.save();
  ctx.textAlign = 'center';
  // Places on the route and places already surveyed get first call on a clear spot.
  const priority = (site) => (game.route.includes(site.id) || (game.leg && game.leg.to === site.id) ? 4 : 0)
    + (voyage.surveyed.includes(site.id) ? 2 : 0)
    + (site.key ? 1 : 0);
  const sites = visibleSites(voyage).slice().sort((a, b) => priority(b) - priority(a));
  for (const site of sites) {
    const p = toScreen(site.x, site.y);
    const r = Math.max(18, site.radius * zoom);
    if (p.x < -r - 60 || p.y < -r - 60 || p.x > ctx.canvas.width + r + 60 || p.y > ctx.canvas.height + r + 60) continue;
    // A name is only worth printing when the place it belongs to is in the clear band.
    if (poster && (p.x < free.x - 20 || p.y < free.y - 20 || p.x > free.x + free.w + 20 || p.y > free.y + free.h + 20)) continue;
    const surveyed = voyage.surveyed.includes(site.id);
    const onRoute = game.route.indexOf(site.id);
    const hovered = hoverId === site.id;
    const colour = surveyed ? 'rgba(120,255,180,0.75)' : onRoute >= 0 ? ROUTE : hovered ? '#ffffff' : 'rgba(150,220,255,0.8)';

    ctx.strokeStyle = colour;
    ctx.lineWidth = (hovered || onRoute >= 0 ? 2.4 : 1.6) * (poster ? 1.6 : 1) * k;
    const span = 0.34;
    for (let i = 0; i < 4; i++) {
      const start = (i / 4) * Math.PI * 2 + Math.PI / 4 - span / 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + (poster ? 16 : 12) * k, start, start + span);
      ctx.stroke();
    }

    const status = statusLine(voyage, site);
    ctx.font = `700 ${nameSize}px ${SANS}`;
    const nameW = ctx.measureText(site.name).width;
    ctx.font = `600 ${statusSize}px ${MONO}`;
    const statusW = ctx.measureText(status).width;
    const boxW = Math.max(nameW, statusW, 120 * k) + padX;

    let spot = null;
    if (poster) {
      const clampX = (x) => Math.max(free.x + 6 * k, Math.min(free.x + free.w - boxW - 6 * k, x));
      // Below, above, right, left, then the four diagonals, then a second ring further out:
      // a name always finds somewhere that is not on the ship or on another name.
      const DIRS = [[0, 1], [0, -1], [1, 0], [-1, 0], [0.72, 0.72], [-0.72, 0.72], [0.72, -0.72], [-0.72, -0.72]];
      const candidates = [];
      for (const ring of [0, 44 * k]) {
        for (const [fx, fy] of DIRS) {
          const reach = r + gap + ring;
          const ax = p.x + fx * (reach + Math.abs(fx) * boxW * 0.5);
          const ay = p.y + fy * (reach + Math.abs(fy) * boxH * 0.5);
          candidates.push({ x: clampX(ax - boxW / 2), y: ay - boxH / 2, w: boxW, h: boxH });
        }
      }
      spot = firstClear(candidates, free, taken, 4 * k);
      if (!spot) continue;
      claim(view, spot);
    } else {
      // The normal interface names every place: below the body, or above it when the panels
      // would cover it.
      const below = p.y + r + gap;
      const above = p.y - r - gap - boxH;
      spot = { x: p.x - boxW / 2, y: below + boxH > free.y + free.h ? above : below, w: boxW, h: boxH };
    }
    const centreX = spot.x + boxW / 2;
    ctx.fillStyle = 'rgba(4,8,16,0.86)';
    ctx.fillRect(spot.x, spot.y, boxW, boxH);
    ctx.font = `700 ${nameSize}px ${SANS}`;
    ctx.fillStyle = '#eaf4ff';
    ctx.fillText(site.name, centreX, spot.y + nameSize);
    ctx.font = `600 ${statusSize}px ${MONO}`;
    ctx.fillStyle = surveyed ? '#8dffc0' : site.key ? '#ffd27a' : '#8fb6cc';
    ctx.fillText(status, centreX, spot.y + nameSize + statusSize + (poster ? 5 : 4) * k);
  }
  ctx.restore();
}

/** Once the Lattice has answered it stays lit: a hard core, a wide bloom and slow rays. */
function drawAnswered(ctx, game, toScreen, camera, time, view) {
  if (!game.voyage.surveyed.includes('lattice')) return;
  const site = siteById('lattice');
  const p = toScreen(site.x, site.y);
  const R = Math.max(26, site.radius * camera.zoom);
  const { k } = view;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bloom = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R * 3.4);
  bloom.addColorStop(0, 'rgba(255,255,255,0.9)');
  bloom.addColorStop(0.22, 'rgba(170,240,255,0.5)');
  bloom.addColorStop(1, 'rgba(90,170,255,0)');
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(p.x, p.y, R * 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200,245,255,0.55)';
  ctx.lineWidth = Math.max(1.5, R * 0.06);
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + time * 0.12;
    const inner = R * 1.2;
    const outer = R * (i % 2 === 0 ? 2.7 : 2.1);
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(a) * inner, p.y + Math.sin(a) * inner);
    ctx.lineTo(p.x + Math.cos(a) * outer, p.y + Math.sin(a) * outer);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draw the whole world. Returns the projector so the HUD can reuse it. */
export function drawChart(ctx, game, camera, width, height, time, hoverId) {
  const toScreen = makeProjector(camera, width, height);
  const poster = Boolean(game.poster);
  const k = poster ? posterScale(width, height) : 1;
  const layout = poster ? posterLayout(width, height) : null;
  const free = layout ? layout.free : { x: 0, y: 70, w: width, h: Math.max(200, height - 160) };
  const shipScreen = toScreen(game.ship.x, game.ship.y);
  const view = { k, poster, free, shipScreen, taken: [] };

  // A discovery lands with a short shake and a wash of light.
  const shake = game.shake ?? 0;
  ctx.save();
  if (shake > 0.001) {
    ctx.translate(Math.sin(time * 91) * shake * 7 * k, Math.cos(time * 77) * shake * 5 * k);
  }
  drawBackdrop(ctx, camera, width, height, time);
  drawStar(ctx, toScreen, camera);
  drawCurrents(ctx, game, toScreen, camera, time, view);
  const segments = drawRoute(ctx, game, toScreen, camera, view);
  drawBodies(ctx, game, toScreen, camera);
  drawAnswered(ctx, game, toScreen, camera, time, view);
  // The ship claims its patch of chart before any name or price is placed. It is drawn at a
  // fixed size on screen, so on a pulled-back chart it would otherwise dwarf a small moon.
  const shipScale = (poster ? Math.max(2.0, Math.min(3.0, camera.zoom * 7.2)) : 1.25) * k;
  claim(view, { x: shipScreen.x - 42 * shipScale, y: shipScreen.y - 26 * shipScale, w: 84 * shipScale, h: 52 * shipScale });
  drawSiteMarkers(ctx, game, toScreen, camera, time, hoverId, view);
  drawTrail(ctx, game.trail ?? [], toScreen, time);
  drawShip(ctx, shipScreen.x, shipScreen.y, game.ship.heading, plumePower(game.ship), time, shipScale);
  claim(view, drawVelocityVector(ctx, shipScreen.x, shipScreen.y, game.ship.vx, game.ship.vy, time, view));
  drawScanOverlay(ctx, game, toScreen, camera.zoom, time, view);
  drawLegTags(ctx, segments, view);
  drawCurrentLabels(ctx, game, toScreen, view);
  ctx.restore();

  const pulse = game.pulse ?? 0;
  if (pulse > 0.01) {
    ctx.fillStyle = `rgba(190,240,255,${0.24 * pulse})`;
    ctx.fillRect(0, 0, width, height);
  }
  return toScreen;
}

/** Which site a screen point is over, or null. */
export function siteAt(game, camera, width, height, sx, sy) {
  const toScreen = makeProjector(camera, width, height);
  let best = null;
  let bestDistance = Infinity;
  for (const site of visibleSites(game.voyage)) {
    const p = toScreen(site.x, site.y);
    const d = Math.hypot(p.x - sx, p.y - sy);
    const reach = Math.max(26, site.radius * camera.zoom + 22);
    if (d <= reach && d < bestDistance) {
      best = site;
      bestDistance = d;
    }
  }
  return best;
}
