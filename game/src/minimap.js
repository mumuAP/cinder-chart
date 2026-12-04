// The corner chart: the whole system at a glance, with the camera's window, the currents, the
// planned route and the ship, so the next decision can be made without zooming out.

import { CONFIG } from './config.js';
import { siteById } from './chart-data.js';
import { visibleSites } from './voyage.js';

export function drawMinimap(ctx, game, rect, camera, width, height) {
  const { x, y, w, h } = rect;
  ctx.save();
  ctx.fillStyle = 'rgba(6,11,20,0.9)';
  ctx.strokeStyle = 'rgba(120,180,220,0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, w - 2, h - 2, 7);
  ctx.clip();

  const pad = 10;
  const scale = Math.min((w - pad * 2) / CONFIG.world.width, (h - pad * 2 - 14) / CONFIG.world.height);
  const ox = x + (w - CONFIG.world.width * scale) / 2;
  const oy = y + 20 + (h - 26 - CONFIG.world.height * scale) / 2;
  const map = (wx, wy) => ({ x: ox + wx * scale, y: oy + wy * scale });

  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.letterSpacing = '2px';
  ctx.fillStyle = '#7fb8d8';
  ctx.textAlign = 'left';
  ctx.fillText('CHART', x + 12, y + 18);
  ctx.letterSpacing = '0px';

  const star = map(CONFIG.star.x, CONFIG.star.y);
  const glow = ctx.createRadialGradient(star.x, star.y, 0, star.x, star.y, 22);
  glow.addColorStop(0, 'rgba(255,220,160,0.9)');
  glow.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(star.x, star.y, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(89,240,192,0.8)';
  ctx.lineWidth = 1.2;
  for (const lane of game.voyage.lanes) {
    const a = map(siteById(lane.from).x, siteById(lane.from).y);
    const b = map(siteById(lane.to).x, siteById(lane.to).y);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  const points = [map(game.ship.x, game.ship.y)];
  if (game.leg) points.push(map(game.leg.targetX, game.leg.targetY));
  for (const leg of game.plan.legs) points.push(map(leg.target.x, leg.target.y));
  if (points.length > 1) {
    ctx.strokeStyle = '#ff9a4d';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
  }

  for (const site of visibleSites(game.voyage)) {
    const p = map(site.x, site.y);
    const r = Math.max(2.2, site.radius * scale * 1.6);
    const done = game.voyage.surveyed.includes(site.id);
    ctx.fillStyle = done ? '#59f0c0' : site.key ? '#ffd27a' : '#9fd8ff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    if (game.route.includes(site.id)) {
      ctx.strokeStyle = '#ff9a4d';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const viewW = (width / camera.zoom) * scale;
  const viewH = (height / camera.zoom) * scale;
  const centre = map(camera.x, camera.y);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(centre.x - viewW / 2, centre.y - viewH / 2, viewW, viewH);

  const ship = map(game.ship.x, game.ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(ship.x + 4, ship.y);
  ctx.lineTo(ship.x - 3, ship.y - 3);
  ctx.lineTo(ship.x - 3, ship.y + 3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
