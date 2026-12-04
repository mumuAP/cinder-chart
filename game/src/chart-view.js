// The chart view: the camera that follows the ship, and everything drawn in world space — the
// star, the bodies, the currents, the planned route, the site markers and the ship itself.

import { CONFIG } from './config.js';
import { siteById } from './chart-data.js';
import { bodySprite, drawAtmosphere, drawRings } from './planet-painter.js';
import { drawBackdrop, drawStarGlow } from './starfield.js';
import { drawShip, drawTrail, drawVelocityVector, plumePower } from './ship-painter.js';
import { drawScanOverlay } from './scan-overlay.js';
import { visibleSites } from './voyage.js';

const ROUTE = '#ff9a4d';
const CURRENT = '#59f0c0';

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

function drawCurrents(ctx, game, toScreen, camera, time) {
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
    ctx.lineWidth = 2.2;
    ctx.setLineDash([12, 9]);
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
      ctx.moveTo(x + (dx / len) * 8, y + (dy / len) * 8);
      ctx.lineTo(x - (dy / len) * 5, y + (dx / len) * 5);
      ctx.lineTo(x + (dy / len) * 5, y - (dx / len) * 5);
      ctx.closePath();
      ctx.fillStyle = CURRENT;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    if (midX > 330 && midX < ctx.canvas.width - 270 && midY > 70 && midY < ctx.canvas.height - 90) {
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = CURRENT;
      ctx.fillText('CURRENT  -45% FUEL', midX, midY - 10);
    }
    ctx.restore();
  }
}

function drawRoute(ctx, game, toScreen, camera) {
  const plan = game.plan;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const points = [toScreen(game.ship.x, game.ship.y)];
  if (game.leg) points.push(toScreen(game.leg.targetX, game.leg.targetY));
  for (const leg of plan.legs) points.push(toScreen(leg.target.x, leg.target.y));
  if (points.length > 1) {
    ctx.strokeStyle = 'rgba(255,154,77,0.28)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.strokeStyle = ROUTE;
    ctx.lineWidth = 2;
    ctx.setLineDash([9, 6]);
    ctx.beginPath();
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  plan.legs.forEach((leg, i) => {
    const p = toScreen(leg.target.x, leg.target.y);
    ctx.fillStyle = leg.dry || leg.late ? '#ff5a4d' : ROUTE;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#140a04';
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), p.x, p.y + 0.5);
  });
  ctx.restore();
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

function drawSiteMarkers(ctx, game, toScreen, camera, time, hoverId) {
  const { voyage } = game;
  const zoom = camera.zoom;
  ctx.save();
  ctx.textAlign = 'center';
  for (const site of visibleSites(voyage)) {
    const p = toScreen(site.x, site.y);
    const r = Math.max(18, site.radius * zoom);
    if (p.x < -r - 60 || p.y < -r - 60 || p.x > ctx.canvas.width + r + 60 || p.y > ctx.canvas.height + r + 60) continue;
    const surveyed = voyage.surveyed.includes(site.id);
    const onRoute = game.route.indexOf(site.id);
    const hovered = hoverId === site.id;
    const colour = surveyed ? 'rgba(120,255,180,0.75)' : onRoute >= 0 ? ROUTE : hovered ? '#ffffff' : 'rgba(150,220,255,0.8)';

    ctx.strokeStyle = colour;
    ctx.lineWidth = hovered || onRoute >= 0 ? 2.4 : 1.6;
    const span = 0.34;
    for (let i = 0; i < 4; i++) {
      const start = (i / 4) * Math.PI * 2 + Math.PI / 4 - span / 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 12, start, start + span);
      ctx.stroke();
    }

    const labelY = p.y + r + 30;
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(4,8,16,0.75)';
    const w = Math.max(ctx.measureText(site.name).width, 120) + 18;
    ctx.fillRect(p.x - w / 2, labelY - 14, w, 34);
    ctx.fillStyle = '#eaf4ff';
    ctx.fillText(site.name, p.x, labelY);
    ctx.font = '600 10px Consolas, "Courier New", monospace';
    ctx.fillStyle = surveyed ? '#8dffc0' : site.key ? '#ffd27a' : '#8fb6cc';
    ctx.fillText(statusLine(voyage, site), p.x, labelY + 14);
  }
  ctx.restore();
}

/** Draw the whole world. Returns the projector so the HUD can reuse it. */
export function drawChart(ctx, game, camera, width, height, time, hoverId) {
  const toScreen = makeProjector(camera, width, height);
  drawBackdrop(ctx, camera, width, height, time);
  drawStar(ctx, toScreen, camera);
  drawCurrents(ctx, game, toScreen, camera, time);
  drawRoute(ctx, game, toScreen, camera);
  drawBodies(ctx, game, toScreen, camera);
  drawSiteMarkers(ctx, game, toScreen, camera, time, hoverId);
  const ship = toScreen(game.ship.x, game.ship.y);
  drawTrail(ctx, game.trail ?? [], toScreen, time);
  drawShip(ctx, ship.x, ship.y, game.ship.heading, plumePower(game.ship), time);
  drawVelocityVector(ctx, ship.x, ship.y, game.ship.vx, game.ship.vy, time);
  drawScanOverlay(ctx, game, toScreen, camera.zoom, time);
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
