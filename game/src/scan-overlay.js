// The survey overlay: the range ring around a site, the pulses that close on it while the scan
// is held, the arc that fills as the survey runs, and the readout that answers when it lands.
// While a survey runs the readout decodes the find it is about to write down, a few characters
// at a time, so the discovery arrives as something you watch resolve.

import { siteById } from './chart-data.js';
import { claim, clampIntoFree, firstClear } from './label-placement.js';

const SANS = '"Segoe UI", system-ui, sans-serif';
const MONO = 'Consolas, "Courier New", monospace';

function arc(ctx, x, y, r, from, to) {
  ctx.beginPath();
  ctx.arc(x, y, r, from, to);
  ctx.stroke();
}

/** The find, revealed as far as the survey has got. */
function decoding(text, progress) {
  const shown = Math.max(0, Math.min(text.length, Math.ceil(text.length * progress)));
  return text.slice(0, shown) + '·'.repeat(text.length - shown);
}

/** How big the readout box is for a set of lines. */
function readoutSize(lines, progress, view) {
  const { k, poster } = view;
  const pad = (poster ? 16 : 11) * k;
  const lineH = (poster ? 31 : 16) * k;
  const w = (poster ? 340 : 186) * k;
  const barH = progress === null ? 0 : (poster ? 10 : 5) * k;
  return { w, h: pad * 1.7 + lines.length * lineH + barH + pad * 0.7, pad, lineH, barH };
}

function readout(ctx, spot, lines, progress, view) {
  const { k, poster } = view;
  const { w, h, pad, lineH, barH } = readoutSize(lines, progress, view);
  const { x, y } = spot;
  ctx.save();
  ctx.fillStyle = 'rgba(6,12,22,0.93)';
  ctx.strokeStyle = 'rgba(120,220,255,0.6)';
  ctx.lineWidth = Math.max(1.2, (poster ? 2 : 1.2) * k);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, (poster ? 10 : 6) * k);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  lines.forEach((line, i) => {
    const size = line.kind === 'head' ? (poster ? 22 : 12) : line.kind === 'find' ? (poster ? 20 : 11) : (poster ? 19 : 11);
    ctx.font = `${line.kind === 'mono' ? 600 : 700} ${Math.round(size * k)}px ${line.kind === 'mono' ? MONO : SANS}`;
    ctx.fillStyle = line.kind === 'head' ? '#bff0ff' : line.kind === 'find' ? '#59f0c0' : '#9cc4da';
    ctx.fillText(line.text, x + pad, y + pad * 1.15 + (i + 0.78) * lineH);
  });
  if (progress !== null) {
    const by = y + h - pad * 0.7 - barH;
    ctx.fillStyle = 'rgba(120,220,255,0.18)';
    ctx.fillRect(x + pad, by, w - pad * 2, barH);
    ctx.fillStyle = '#7fe3ff';
    ctx.fillRect(x + pad, by, (w - pad * 2) * Math.min(1, progress), barH);
  }
  ctx.restore();
}

/**
 * Where the readout goes: beside the ship in the normal interface; beside the body, clear of
 * the panels and of every other label, in large type.
 */
function readoutSpot(view, centre, bodyR, shipScreen, size) {
  const { k, poster, free, taken } = view;
  const { w, h } = size;
  if (!poster || !free) return { x: shipScreen.x + 34, y: shipScreen.y - 62 };
  const reach = bodyR + 40 * k;
  const candidates = [
    { x: centre.x + reach, y: centre.y - h / 2, w, h },
    { x: centre.x - reach - w, y: centre.y - h / 2, w, h },
    { x: centre.x - w / 2, y: centre.y - reach - h, w, h },
    { x: centre.x - w / 2, y: centre.y + reach, w, h },
    { x: centre.x + reach * 0.7, y: centre.y - reach * 0.7 - h, w, h },
    { x: centre.x - reach * 0.7 - w, y: centre.y - reach * 0.7 - h, w, h },
  ];
  const spot = firstClear(candidates, free, taken, 10 * k);
  return spot ?? clampIntoFree(candidates[0], free, 10 * k);
}

/** Everything the scanner draws on top of the chart. */
export function drawScanOverlay(ctx, game, toScreen, zoom, time, view = { k: 1, poster: false, free: null, taken: [] }) {
  const { voyage, ship } = game;
  const site = game.inRange ? siteById(game.inRange) : null;
  if (!site) return;
  const { k, poster } = view;
  const centre = toScreen(site.x, site.y);
  const bodyR = site.radius * zoom;
  const rangeR = (site.radius + voyage.scanRange) * zoom;
  const surveyed = voyage.surveyed.includes(site.id);

  if (surveyed) {
    ctx.save();
    ctx.strokeStyle = 'rgba(120,255,180,0.5)';
    ctx.lineWidth = (poster ? 2.4 : 1.5) * k;
    ctx.setLineDash([3 * k, 7 * k]);
    arc(ctx, centre.x, centre.y, bodyR + (poster ? 16 : 12) * k, 0, Math.PI * 2);
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.strokeStyle = 'rgba(120,220,255,0.3)';
  ctx.lineWidth = (poster ? 2.4 : 1.2) * k;
  ctx.setLineDash([5 * k, 8 * k]);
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
      ctx.strokeStyle = `rgba(150,235,255,${0.65 * (1 - phase)})`;
      ctx.lineWidth = (poster ? 4 : 2) * k;
      arc(ctx, centre.x, centre.y, r, 0, Math.PI * 2);
    }
    ctx.strokeStyle = 'rgba(150,235,255,0.8)';
    ctx.lineWidth = (poster ? 2.4 : 1.2) * k;
    ctx.beginPath();
    ctx.moveTo(shipScreen.x, shipScreen.y);
    ctx.lineTo(centre.x, centre.y);
    ctx.stroke();
    ctx.strokeStyle = '#7fe3ff';
    ctx.lineWidth = (poster ? 9 : 4) * k;
    ctx.lineCap = 'round';
    arc(ctx, centre.x, centre.y, bodyR + (poster ? 15 : 9) * k, -Math.PI / 2, -Math.PI / 2 + Math.min(1, scan.progress) * Math.PI * 2);
    ctx.lineCap = 'butt';
    const find = site.discovery ? site.discovery.title : `${site.name} surveyed`;
    const lines = [
      { kind: 'head', text: `SURVEYING ${site.name.toUpperCase()}` },
      { kind: 'mono', text: `signal ${Math.round(scan.progress * 100)}% · ${Math.round(site.data * voyage.dataScale)} data` },
      { kind: 'find', text: decoding(find.toUpperCase(), scan.progress) },
    ];
    const spot = readoutSpot(view, centre, bodyR, shipScreen, readoutSize(lines, scan.progress, view));
    claim(view, spot);
    readout(ctx, spot, lines, scan.progress, view);
  } else {
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.strokeStyle = `rgba(150,235,255,${0.35 + 0.35 * pulse})`;
    ctx.lineWidth = (poster ? 3 : 2) * k;
    for (let i = 0; i < 4; i++) {
      const start = (i / 4) * Math.PI * 2 + time * 0.4;
      arc(ctx, centre.x, centre.y, bodyR + (poster ? 20 : 14) * k, start, start + 0.5);
    }
    const lines = [
      { kind: 'head', text: site.name.toUpperCase() },
      { kind: 'mono', text: 'in range · hold SPACE' },
    ];
    const spot = readoutSpot(view, centre, bodyR, shipScreen, readoutSize(lines, null, view));
    claim(view, spot);
    readout(ctx, spot, lines, null, view);
  }
  ctx.restore();
}
