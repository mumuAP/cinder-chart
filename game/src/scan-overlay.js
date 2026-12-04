// The survey overlay: the range ring around a site, the pulses that close on it while the scan
// is held, the arc that fills as the survey runs, and the readout that answers when it lands.

import { siteById } from './chart-data.js';

function arc(ctx, x, y, r, from, to) {
  ctx.beginPath();
  ctx.arc(x, y, r, from, to);
  ctx.stroke();
}

function readout(ctx, x, y, lines, progress) {
  const w = 186;
  const h = 20 + lines.length * 16 + 12;
  ctx.save();
  ctx.fillStyle = 'rgba(6,12,22,0.88)';
  ctx.strokeStyle = 'rgba(120,220,255,0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  lines.forEach((line, i) => {
    ctx.font = i === 0 ? '700 12px "Segoe UI", system-ui, sans-serif' : '600 11px Consolas, "Courier New", monospace';
    ctx.fillStyle = i === 0 ? '#bff0ff' : '#8fb6cc';
    ctx.fillText(line, x + 11, y + 19 + i * 16);
  });
  if (progress !== null) {
    ctx.fillStyle = 'rgba(120,220,255,0.18)';
    ctx.fillRect(x + 11, y + h - 13, w - 22, 5);
    ctx.fillStyle = '#7fe3ff';
    ctx.fillRect(x + 11, y + h - 13, (w - 22) * Math.min(1, progress), 5);
  }
  ctx.restore();
}

/** Everything the scanner draws on top of the chart. */
export function drawScanOverlay(ctx, game, toScreen, zoom, time) {
  const { voyage, ship } = game;
  const site = game.inRange ? siteById(game.inRange) : null;
  if (!site) return;
  const centre = toScreen(site.x, site.y);
  const bodyR = site.radius * zoom;
  const rangeR = (site.radius + voyage.scanRange) * zoom;
  const surveyed = voyage.surveyed.includes(site.id);

  if (surveyed) {
    ctx.save();
    ctx.strokeStyle = 'rgba(120,255,180,0.5)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 7]);
    arc(ctx, centre.x, centre.y, bodyR + 12, 0, Math.PI * 2);
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.strokeStyle = 'rgba(120,220,255,0.3)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([5, 8]);
  arc(ctx, centre.x, centre.y, rangeR, 0, Math.PI * 2);
  ctx.setLineDash([]);

  const shipScreen = toScreen(ship.x, ship.y);
  if (game.leg) {
    // Still under way: the ring is enough, the prompt would only be in the way.
    ctx.restore();
    return;
  }
  if (game.scan) {
    const scan = game.scan;
    for (let i = 0; i < 3; i++) {
      const phase = (scan.clock * 0.85 + i / 3) % 1;
      const r = rangeR - (rangeR - bodyR) * phase;
      ctx.strokeStyle = `rgba(150,235,255,${0.6 * (1 - phase)})`;
      ctx.lineWidth = 2;
      arc(ctx, centre.x, centre.y, r, 0, Math.PI * 2);
    }
    ctx.strokeStyle = 'rgba(150,235,255,0.75)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(shipScreen.x, shipScreen.y);
    ctx.lineTo(centre.x, centre.y);
    ctx.stroke();
    ctx.strokeStyle = '#7fe3ff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    arc(ctx, centre.x, centre.y, bodyR + 9, -Math.PI / 2, -Math.PI / 2 + Math.min(1, scan.progress) * Math.PI * 2);
    ctx.lineCap = 'butt';
    const lines = [
      `SURVEYING ${site.name.toUpperCase()}`,
      `signal ${Math.round(scan.progress * 100)}%`,
      `value ${Math.round(site.data * voyage.dataScale)} data`,
    ];
    readout(ctx, shipScreen.x + 34, shipScreen.y - 78, lines, scan.progress);
  } else {
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.strokeStyle = `rgba(150,235,255,${0.35 + 0.35 * pulse})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const start = (i / 4) * Math.PI * 2 + time * 0.4;
      arc(ctx, centre.x, centre.y, bodyR + 14, start, start + 0.5);
    }
    readout(ctx, shipScreen.x + 34, shipScreen.y - 62, [`${site.name.toUpperCase()}`, 'in range'], null);
  }
  ctx.restore();
}
