// The two full-screen cards: the briefing the voyage opens with, and the report it ends with.
// Both are drawn over the live chart, so the game behind them is still the real thing.

import { buildReport } from './logbook.js';

const INK = '#eaf4ff';
const DIM = '#8fb6cc';
const GOOD = '#59f0c0';
const ACCENT = '#ff9a4d';

function veil(ctx, width, height, alpha) {
  ctx.fillStyle = `rgba(3,6,12,${alpha})`;
  ctx.fillRect(0, 0, width, height);
}

function card(ctx, width, height, w, h) {
  const x = width / 2 - w / 2;
  const y = height / 2 - h / 2;
  ctx.fillStyle = 'rgba(6,12,22,0.96)';
  ctx.strokeStyle = 'rgba(120,180,220,0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  return { x, y, w, h };
}

export function drawBriefing(ctx, game, width, height) {
  veil(ctx, width, height, 0.55);
  const box = card(ctx, width, height, 620, 360);
  const { x, y } = box;
  ctx.textAlign = 'left';
  ctx.font = '700 30px "Segoe UI", system-ui, sans-serif';
  ctx.letterSpacing = '8px';
  ctx.fillStyle = INK;
  ctx.fillText('CINDER CHART', x + 34, y + 58);
  ctx.letterSpacing = '0px';
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = DIM;
  ctx.fillText('One ship, one tank, one window. Chart the outer system before it closes.', x + 34, y + 86);

  const rows = [
    ['Click a place', 'add it to the route. Every leg is priced in fuel and days.'],
    ['ENTER', 'engage the route. The ship burns, coasts and brakes to a stop.'],
    ['Hold SPACE', 'survey the place you are parked at. What you find changes the next leg.'],
    ['W A S D  /  X', 'fly by hand, or brake. Nothing slows you out here but your own drive.'],
    ['Three keys', 'the deep sites hold a phrase. The Lattice only answers to all three.'],
    ['T', 'switch to the large-type interface and back.'],
  ];
  let rowY = y + 126;
  for (const [key, text] of rows) {
    ctx.font = '700 12px Consolas, "Courier New", monospace';
    ctx.fillStyle = ACCENT;
    ctx.fillText(key, x + 34, rowY);
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#b9cadb';
    ctx.fillText(text, x + 150, rowY);
    rowY += 30;
  }

  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.letterSpacing = '2px';
  ctx.fillStyle = GOOD;
  ctx.textAlign = 'center';
  ctx.fillText('PRESS ANY KEY OR CLICK TO BEGIN', width / 2, y + box.h - 30);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
}

export function drawReport(ctx, game, width, height) {
  const report = buildReport(game.voyage);
  veil(ctx, width, height, 0.62);
  const box = card(ctx, width, height, 660, 430);
  const { x, y } = box;
  ctx.textAlign = 'left';
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.letterSpacing = '3px';
  ctx.fillStyle = report.reached ? GOOD : ACCENT;
  ctx.fillText(report.reached ? 'VOYAGE COMPLETE' : 'VOYAGE ENDED', x + 34, y + 42);
  ctx.letterSpacing = '0px';
  ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = INK;
  ctx.fillText(report.headline, x + 34, y + 78);

  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffd27a';
  ctx.fillText(`Rank: ${report.rank}`, x + 34, y + 106);

  report.lines.forEach((line, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const lx = x + 34 + col * 300;
    const ly = y + 146 + row * 44;
    ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
    ctx.letterSpacing = '2px';
    ctx.fillStyle = '#7fb8d8';
    ctx.fillText(line.label.toUpperCase(), lx, ly);
    ctx.letterSpacing = '0px';
    ctx.font = '700 18px Consolas, "Courier New", monospace';
    ctx.fillStyle = INK;
    ctx.fillText(line.value, lx, ly + 22);
  });

  ctx.fillStyle = 'rgba(120,180,220,0.2)';
  ctx.fillRect(x + 34, y + 292, box.w - 68, 1);
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.letterSpacing = '2px';
  ctx.fillStyle = '#7fb8d8';
  ctx.fillText('WHAT THE LOG HOLDS', x + 34, y + 316);
  ctx.letterSpacing = '0px';
  report.entries.slice(-5).forEach((entry, i) => {
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = INK;
    ctx.fillText(entry.title, x + 34, y + 340 + i * 18);
    ctx.font = '600 11px Consolas, "Courier New", monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = entry.short ? GOOD : DIM;
    ctx.fillText(entry.short || `+${entry.gain} data`, x + box.w - 34, y + 340 + i * 18);
    ctx.textAlign = 'left';
  });

  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.letterSpacing = '2px';
  ctx.fillStyle = GOOD;
  ctx.textAlign = 'center';
  ctx.fillText('PRESS R TO SAIL AGAIN', width / 2, y + box.h - 22);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
}
