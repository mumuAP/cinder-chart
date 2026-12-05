// The interface drawn over the chart: the gauge strip, the logbook, the route card, the button
// row and the one-line message. Everything here reads the game and lays out its own rectangles,
// and the same rectangles are what the input module hit-tests against.

import { CONFIG, modeById } from './config.js';
import { siteById } from './chart-data.js';
import { drawPosterHud } from './poster-hud.js';

const PANEL = 'rgba(6,11,20,0.88)';
const EDGE = 'rgba(120,180,220,0.3)';
const INK = '#eaf4ff';
const DIM = '#8fb6cc';
const GOOD = '#59f0c0';
const WARN = '#ff6b5c';
const ACCENT = '#ff9a4d';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function header(ctx, text, x, y) {
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.letterSpacing = '2px';
  ctx.fillStyle = '#7fb8d8';
  ctx.textAlign = 'left';
  ctx.fillText(text, x, y);
  ctx.letterSpacing = '0px';
}

function wrap(ctx, text, maxWidth, maxLines) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    } else {
      line = trial;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  return lines;
}

/** Where everything sits for a given window size. */
export function hudLayout(width, height) {
  const routeX = width - 250;
  const routeY = 232;
  const buttons = [];
  const gap = 8;
  const row = [
    { id: 'engage', label: 'ENGAGE ROUTE', w: 152, primary: true },
    { id: 'scan', label: 'HOLD TO SURVEY', w: 138 },
    { id: 'mode:drift', label: 'DRIFT', w: 66 },
    { id: 'mode:cruise', label: 'CRUISE', w: 72 },
    { id: 'mode:burn', label: 'BURN', w: 62 },
    { id: 'clear', label: 'CLEAR', w: 68 },
    { id: 'tug', label: 'CALL TUG', w: 92 },
  ];
  const total = row.reduce((sum, b) => sum + b.w, 0) + gap * (row.length - 1);
  let x = Math.max(12, (width - total) / 2);
  const y = height - 66;
  for (const b of row) {
    buttons.push({ ...b, x, y, h: 34 });
    x += b.w + gap;
  }
  return {
    topBar: { x: 0, y: 0, w: width, h: 56 },
    log: { x: 14, y: 70, w: 292, h: Math.min(356, height - 176) },
    minimap: { x: routeX, y: 70, w: 236, h: 150 },
    route: { x: routeX, y: routeY, w: 236, h: Math.max(120, height - routeY - 96) },
    buttons,
    messageY: height - 80,
    helpY: height - 16,
  };
}

export function buttonAt(layout, x, y) {
  for (const b of layout.buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

function gauge(ctx, x, y, label, value, max, text, colour) {
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.letterSpacing = '2px';
  ctx.fillStyle = '#7fb8d8';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y);
  ctx.letterSpacing = '0px';
  const w = 158;
  const low = value / max < 0.2;
  ctx.fillStyle = 'rgba(120,180,220,0.16)';
  ctx.fillRect(x, y + 8, w, 9);
  ctx.fillStyle = low ? WARN : colour;
  ctx.fillRect(x, y + 8, w * Math.max(0, Math.min(1, value / max)), 9);
  ctx.font = '700 15px Consolas, "Courier New", monospace';
  ctx.fillStyle = low ? WARN : INK;
  ctx.fillText(text, x + w + 10, y + 17);
}

function drawTopBar(ctx, game, layout) {
  const { voyage } = game;
  const y = 34;
  ctx.fillStyle = 'rgba(4,8,16,0.9)';
  ctx.fillRect(0, 0, layout.topBar.w, layout.topBar.h);
  ctx.fillStyle = 'rgba(120,180,220,0.25)';
  ctx.fillRect(0, layout.topBar.h - 1, layout.topBar.w, 1);

  ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
  ctx.letterSpacing = '4px';
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.fillText('CINDER CHART', 18, 26);
  ctx.letterSpacing = '0px';
  ctx.font = '600 10px Consolas, "Courier New", monospace';
  ctx.fillStyle = DIM;
  ctx.fillText('survey ship  ·  outer system', 18, 44);

  gauge(ctx, 250, y - 14, 'FUEL', voyage.fuel, voyage.tank, `${Math.round(voyage.fuel)}/${voyage.tank}`, '#ffb347');
  gauge(ctx, 478, y - 14, 'DAYS LEFT', voyage.daysLeft, CONFIG.daysAtLaunch, `${Math.ceil(voyage.daysLeft)}`, '#7fe3ff');

  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.letterSpacing = '2px';
  ctx.fillStyle = '#7fb8d8';
  ctx.fillText('DATA', 700, y - 14);
  ctx.letterSpacing = '0px';
  ctx.font = '700 19px Consolas, "Courier New", monospace';
  ctx.fillStyle = INK;
  ctx.fillText(`${voyage.data}`, 700, y + 9);

  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.letterSpacing = '2px';
  ctx.fillStyle = '#7fb8d8';
  ctx.fillText('KEYS', 790, y - 14);
  ctx.letterSpacing = '0px';
  for (let i = 0; i < CONFIG.keysNeeded; i++) {
    const held = voyage.keys > i;
    ctx.beginPath();
    ctx.moveTo(794 + i * 24, y + 2);
    ctx.lineTo(802 + i * 24, y - 6);
    ctx.lineTo(810 + i * 24, y + 2);
    ctx.lineTo(802 + i * 24, y + 10);
    ctx.closePath();
    ctx.fillStyle = held ? '#ffd27a' : 'rgba(120,180,220,0.2)';
    ctx.fill();
    ctx.strokeStyle = held ? '#fff2c4' : EDGE;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.font = '600 11px Consolas, "Courier New", monospace';
  ctx.textAlign = 'right';
  ctx.fillStyle = DIM;
  const where = game.leg ? `under way to ${siteById(game.leg.to).name}` : game.ship.atSite ? `at ${siteById(game.ship.atSite).name}` : 'in open space';
  ctx.fillText(where, layout.topBar.w - 18, 33);
}

function drawLogbook(ctx, game, layout) {
  const { x, y, w, h } = layout.log;
  panel(ctx, x, y, w, h);
  header(ctx, 'LOGBOOK', x + 12, y + 19);
  ctx.font = '600 10px Consolas, "Courier New", monospace';
  ctx.textAlign = 'right';
  ctx.fillStyle = DIM;
  ctx.fillText(`${game.voyage.log.length} entries`, x + w - 12, y + 19);

  const entries = game.voyage.log.slice().reverse();
  if (entries.length === 0) {
    ctx.textAlign = 'left';
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = DIM;
    ctx.fillText('Nothing surveyed yet.', x + 12, y + 46);
    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#6f8ea6';
    wrap(ctx, 'Fly to a place, hold SPACE inside its ring, and what you find goes in here.', w - 24, 3).forEach((line, i) => {
      ctx.fillText(line, x + 12, y + 68 + i * 15);
    });
    return;
  }

  let rowY = y + 40;
  const rowH = 76;
  for (const entry of entries.slice(0, Math.max(1, Math.floor((h - 48) / rowH)))) {
    ctx.textAlign = 'left';
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = INK;
    ctx.fillText(entry.title, x + 12, rowY + 4);
    ctx.font = '600 10px Consolas, "Courier New", monospace';
    ctx.fillStyle = '#ffd27a';
    ctx.fillText(`day ${entry.day}  ·  ${entry.site}  ·  +${entry.gain} data`, x + 12, rowY + 19);
    if (entry.effect) {
      ctx.fillStyle = GOOD;
      ctx.fillText(entry.effect, x + 12, rowY + 33);
    }
    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#9db4c8';
    const lines = wrap(ctx, entry.text, w - 26, 2);
    lines.forEach((line, i) => ctx.fillText(line, x + 12, rowY + 48 + i * 14));
    rowY += rowH;
    ctx.fillStyle = 'rgba(120,180,220,0.14)';
    ctx.fillRect(x + 12, rowY - 12, w - 24, 1);
  }
}

function drawRouteCard(ctx, game, layout) {
  const { x, y, w, h } = layout.route;
  panel(ctx, x, y, w, h);
  header(ctx, 'ROUTE', x + 12, y + 19);
  ctx.font = '600 10px Consolas, "Courier New", monospace';
  ctx.textAlign = 'right';
  ctx.fillStyle = DIM;
  ctx.fillText(`${modeById(game.voyage.mode).label}  ${Math.round(modeById(game.voyage.mode).speed)} u/s`, x + w - 12, y + 19);

  const plan = game.plan;
  ctx.textAlign = 'left';
  if (game.leg) {
    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = ACCENT;
    ctx.fillText(`Flying to ${siteById(game.leg.to).name}`, x + 12, y + 40);
  }
  const top = y + (game.leg ? 54 : 38);

  if (plan.legs.length === 0) {
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = DIM;
    wrap(ctx, 'Click places on the chart to build a route. Every leg is priced before you leave.', w - 24, 4).forEach((line, i) => {
      ctx.fillText(line, x + 12, top + 12 + i * 16);
    });
    return;
  }

  const maxRows = Math.max(2, Math.floor((h - 118) / 30));
  plan.legs.slice(0, maxRows).forEach((leg, i) => {
    const rowY = top + i * 30;
    const bad = leg.dry || leg.late;
    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = bad ? WARN : INK;
    ctx.fillText(`${i + 1}  ${leg.name}`, x + 12, rowY + 12);
    ctx.font = '600 10px Consolas, "Courier New", monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = bad ? WARN : leg.lane ? GOOD : DIM;
    ctx.fillText(`${leg.fuel.toFixed(1)}f  ${leg.days.toFixed(1)}d${leg.lane ? '  current' : ''}`, x + w - 12, rowY + 12);
    ctx.textAlign = 'left';
    if (leg.unlocks) {
      ctx.fillStyle = GOOD;
      ctx.fillText(`unlocks ${leg.unlocks}`, x + 26, rowY + 25);
    }
  });
  if (plan.legs.length > maxRows) {
    ctx.font = '600 10px Consolas, "Courier New", monospace';
    ctx.fillStyle = DIM;
    ctx.fillText(`+ ${plan.legs.length - maxRows} more`, x + 12, top + maxRows * 30 + 10);
  }

  const footY = y + h - 46;
  ctx.fillStyle = 'rgba(120,180,220,0.2)';
  ctx.fillRect(x + 12, footY - 14, w - 24, 1);
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.letterSpacing = '2px';
  ctx.fillStyle = '#7fb8d8';
  ctx.fillText('TOTAL', x + 12, footY + 2);
  ctx.letterSpacing = '0px';
  ctx.font = '700 13px Consolas, "Courier New", monospace';
  ctx.textAlign = 'right';
  ctx.fillStyle = plan.dryAt >= 0 ? WARN : INK;
  ctx.fillText(`${plan.fuel.toFixed(1)} fuel`, x + w - 12, footY + 2);
  ctx.fillStyle = plan.lateAt >= 0 ? WARN : INK;
  ctx.fillText(`${plan.days.toFixed(1)} days`, x + w - 12, footY + 20);

  ctx.textAlign = 'left';
  ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
  if (plan.dryAt >= 0) {
    ctx.fillStyle = WARN;
    ctx.fillText(`Tank runs dry on leg ${plan.dryAt + 1}.`, x + 12, footY + 20);
  } else if (plan.lateAt >= 0) {
    ctx.fillStyle = WARN;
    ctx.fillText(`Window closes on leg ${plan.lateAt + 1}.`, x + 12, footY + 20);
  } else if (plan.endsVoyage) {
    ctx.fillStyle = GOOD;
    ctx.fillText('This route ends at the Lattice.', x + 12, footY + 20);
  }
}

function drawButtons(ctx, game, layout, hoverId, time) {
  const { voyage } = game;
  for (const b of layout.buttons) {
    const hovered = hoverId === b.id;
    const active = b.id === `mode:${voyage.mode}`;
    const scanning = b.id === 'scan' && game.scan;
    let fill = 'rgba(10,20,34,0.92)';
    let stroke = EDGE;
    let ink = INK;
    if (b.primary) {
      fill = game.route.length > 0 && !game.leg ? 'rgba(255,154,77,0.92)' : 'rgba(60,44,30,0.9)';
      ink = game.route.length > 0 && !game.leg ? '#1a0d04' : '#8a7460';
      stroke = 'rgba(255,154,77,0.6)';
    }
    if (active) {
      fill = 'rgba(127,227,255,0.9)';
      ink = '#04121c';
      stroke = '#bff0ff';
    }
    if (scanning) {
      fill = 'rgba(89,240,192,0.92)';
      ink = '#03140f';
      stroke = '#c9fff0';
    }
    if (hovered) stroke = '#ffffff';
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = hovered ? 2 : 1.2;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 6);
    ctx.fill();
    ctx.stroke();
    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    ctx.letterSpacing = '1px';
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
    ctx.letterSpacing = '0px';
    ctx.textBaseline = 'alphabetic';
  }

  ctx.font = '600 11px Consolas, "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(143,182,204,0.85)';
  ctx.fillText('W A S D  thrust   ·   X  brake   ·   SPACE  survey   ·   ENTER  engage   ·   1 2 3  speed   ·   DRAG  pan   ·   WHEEL  zoom   ·   C  centre   ·   P  pause   ·   R  new voyage', layout.topBar.w / 2, layout.helpY);
}

function drawMessage(ctx, game, layout) {
  if (!game.message) return;
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  const w = ctx.measureText(game.message).width + 28;
  const x = layout.topBar.w / 2 - w / 2;
  ctx.fillStyle = 'rgba(6,11,20,0.92)';
  ctx.strokeStyle = 'rgba(255,154,77,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, layout.messageY - 17, w, 26, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.fillText(game.message, layout.topBar.w / 2, layout.messageY);
}

function drawFlash(ctx, game, layout) {
  const flash = game.flash;
  if (!flash || game.showReport) return;
  const w = 420;
  const h = 108;
  const x = layout.topBar.w / 2 - w / 2;
  const y = 74;
  const fade = Math.min(1, (7 - flash.age) / 1.2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, fade);
  ctx.fillStyle = 'rgba(6,14,24,0.95)';
  ctx.strokeStyle = GOOD;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.letterSpacing = '2px';
  ctx.fillStyle = GOOD;
  ctx.fillText('DISCOVERY', x + 16, y + 22);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'right';
  ctx.font = '700 11px Consolas, "Courier New", monospace';
  ctx.fillStyle = '#ffd27a';
  ctx.fillText(`+${flash.gain} data`, x + w - 16, y + 22);
  ctx.textAlign = 'left';
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = INK;
  ctx.fillText(flash.title, x + 16, y + 46);
  ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9db4c8';
  wrap(ctx, flash.text, w - 32, 2).forEach((line, i) => ctx.fillText(line, x + 16, y + 66 + i * 15));
  if (flash.effect) {
    ctx.font = '700 11px Consolas, "Courier New", monospace';
    ctx.fillStyle = GOOD;
    ctx.fillText(flash.effect, x + 16, y + h - 12);
  }
  ctx.restore();
}

export function drawHud(ctx, game, layout, hoverId, time, width, height) {
  if (game.poster) {
    drawPosterHud(ctx, game, width, height);
    return;
  }
  drawTopBar(ctx, game, layout);
  drawLogbook(ctx, game, layout);
  drawRouteCard(ctx, game, layout);
  drawButtons(ctx, game, layout, hoverId, time);
  drawMessage(ctx, game, layout);
  drawFlash(ctx, game, layout);
}
