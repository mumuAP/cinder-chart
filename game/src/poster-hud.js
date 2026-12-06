// The large-type interface. It reads the same voyage, plan and logbook the normal HUD reads and
// draws fewer words at a much larger size, so the game still reads on a small screen or in a
// still frame. Press T to switch between the two. Nothing in here changes a rule: it only
// chooses what to show and how big to draw it.
//
// It is drawn as two soft bars laid over the chart rather than as panels around it, so the
// scene fills the whole window and the words sit on top of it like a heads-up display.
//
// Everything is laid out for a 1280x720 window and multiplied by the window's scale, so the
// proportions hold on a larger one.

import { CONFIG, modeById } from './config.js';
import { lastEntry } from './logbook.js';
import { planRoute } from './route-planner.js';

const SANS = '"Segoe UI", system-ui, sans-serif';
const MONO = 'Consolas, "Courier New", monospace';
const INK = '#eaf4ff';
const DIM = '#9cc4da';
const LABEL = '#7fb8d8';
const GOOD = '#59f0c0';
const WARN = '#ff6b5c';
const GOLD = '#ffd27a';
const EDGE = 'rgba(120,180,220,0.34)';
const TAGLINE = 'Plan a route · burn fuel · scan worlds · every find redraws the map';

/** How much bigger than the 1280x720 design the window is. */
export function posterScale(width, height) {
  return Math.max(1, Math.min(width / 1280, height / 720));
}

/** Where the two bars sit. `free` is the part of the window labels may use. */
export function posterLayout(width, height) {
  const k = posterScale(width, height);
  const topH = 104 * k;
  const bandH = 120 * k;
  const gap = 12 * k;
  const bandY = height - bandH - gap;
  const inner = width - gap * 2;
  const bannerW = Math.round(inner * 0.435);
  const routeW = Math.round(inner * 0.295);
  const logX = gap + bannerW + gap + routeW + gap;
  return {
    k,
    top: { x: 0, y: 0, w: width, h: topH },
    banner: { x: gap, y: bandY, w: bannerW, h: bandH },
    route: { x: gap + bannerW + gap, y: bandY, w: routeW, h: bandH },
    log: { x: logX, y: bandY, w: width - gap - logX, h: bandH },
    free: { x: 0, y: topH, w: width, h: bandY - topH },
  };
}

function font(ctx, weight, size, k, family = SANS) {
  ctx.font = `${weight} ${Math.round(size * k)}px ${family}`;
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

function stat(ctx, x, y, k, label, value, colour, bar, barWidth) {
  ctx.textAlign = 'left';
  font(ctx, 700, 18, k);
  ctx.letterSpacing = `${Math.round(2 * k)}px`;
  ctx.fillStyle = LABEL;
  ctx.fillText(label, x, y);
  ctx.letterSpacing = '0px';
  font(ctx, 700, 30, k, MONO);
  ctx.fillStyle = colour;
  ctx.fillText(value, x, y + 32 * k);
  if (bar !== null) {
    ctx.fillStyle = 'rgba(120,180,220,0.2)';
    ctx.fillRect(x, y + 41 * k, barWidth, 6 * k);
    ctx.fillStyle = colour;
    ctx.fillRect(x, y + 41 * k, barWidth * Math.max(0, Math.min(1, bar)), 6 * k);
  }
}

function drawKeys(ctx, x, y, k, held) {
  ctx.textAlign = 'left';
  font(ctx, 700, 18, k);
  ctx.letterSpacing = `${Math.round(2 * k)}px`;
  ctx.fillStyle = LABEL;
  ctx.fillText('KEYS', x, y);
  ctx.letterSpacing = '0px';
  for (let i = 0; i < CONFIG.keysNeeded; i++) {
    const cx = x + 12 * k + i * 34 * k;
    const cy = y + 22 * k;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 13 * k);
    ctx.lineTo(cx + 11 * k, cy);
    ctx.lineTo(cx, cy + 13 * k);
    ctx.lineTo(cx - 11 * k, cy);
    ctx.closePath();
    ctx.fillStyle = held > i ? GOLD : 'rgba(120,180,220,0.22)';
    ctx.fill();
    ctx.strokeStyle = held > i ? '#fff2c4' : EDGE;
    ctx.lineWidth = Math.max(1, 1.4 * k);
    ctx.stroke();
  }
  font(ctx, 700, 30, k, MONO);
  ctx.fillStyle = held >= CONFIG.keysNeeded ? GOLD : INK;
  ctx.fillText(`${held}/${CONFIG.keysNeeded}`, x + 118 * k, y + 32 * k);
}

/** The top bar: a soft shade over the chart, then the title and the four numbers. */
function drawTopBar(ctx, game, L, width) {
  const { k } = L;
  const { voyage } = game;
  const shade = ctx.createLinearGradient(0, 0, 0, 150 * k);
  shade.addColorStop(0, 'rgba(3,6,12,0.95)');
  shade.addColorStop(0.62, 'rgba(3,6,12,0.82)');
  shade.addColorStop(1, 'rgba(3,6,12,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, 150 * k);

  ctx.textAlign = 'left';
  font(ctx, 700, 22, k);
  ctx.letterSpacing = `${Math.round(4 * k)}px`;
  ctx.fillStyle = INK;
  ctx.fillText('CINDER CHART', 20 * k, 34 * k);
  ctx.letterSpacing = '0px';

  ctx.textAlign = 'right';
  font(ctx, 600, 18, k);
  ctx.fillStyle = DIM;
  ctx.fillText(TAGLINE, width - 20 * k, 34 * k);
  ctx.textAlign = 'left';

  const blockW = (width - 40 * k) / 4;
  const y = 58 * k;
  const barW = Math.min(210 * k, blockW - 40 * k);
  const fuelLow = voyage.fuel / voyage.tank < 0.2;
  const daysLow = voyage.daysLeft / CONFIG.daysAtLaunch < 0.2;
  stat(ctx, 20 * k, y, k, 'FUEL', `${Math.round(voyage.fuel)} / ${voyage.tank}`, fuelLow ? WARN : '#ffb347', voyage.fuel / voyage.tank, barW);
  stat(ctx, 20 * k + blockW, y, k, 'DAYS LEFT', `${Math.ceil(voyage.daysLeft)}`, daysLow ? WARN : '#7fe3ff', voyage.daysLeft / CONFIG.daysAtLaunch, barW);
  stat(ctx, 20 * k + blockW * 2, y, k, 'DATA', `${voyage.data}`, INK, null, barW);
  drawKeys(ctx, 20 * k + blockW * 3, y, k, voyage.keys);
}

/** The find that just landed, or the latest one, in words big enough to read across a room. */
function drawBanner(ctx, game, r, k) {
  const flash = game.flash;
  const entry = flash ?? lastEntry(game.voyage);
  const pad = 20 * k;
  ctx.textAlign = 'left';
  font(ctx, 700, 18, k);
  ctx.letterSpacing = `${Math.round(2 * k)}px`;
  ctx.fillStyle = flash ? GOOD : LABEL;
  ctx.fillText(flash ? 'DISCOVERY' : 'LATEST FIND', r.x + pad, r.y + 28 * k);
  ctx.letterSpacing = '0px';

  if (!entry) {
    font(ctx, 700, 22, k);
    ctx.fillStyle = DIM;
    ctx.fillText('Nothing surveyed yet.', r.x + pad, r.y + 62 * k);
    font(ctx, 600, 19, k);
    ctx.fillStyle = DIM;
    ctx.fillText('Fly to a place and hold SPACE inside its ring.', r.x + pad, r.y + 90 * k);
    return;
  }

  ctx.textAlign = 'right';
  font(ctx, 700, 20, k, MONO);
  ctx.fillStyle = GOLD;
  ctx.fillText(`+${entry.gain} DATA`, r.x + r.w - pad, r.y + 28 * k);
  ctx.textAlign = 'left';

  font(ctx, 700, 26, k);
  ctx.fillStyle = INK;
  ctx.fillText(entry.title, r.x + pad, r.y + 60 * k);

  const text = entry.effect || entry.text;
  const room = r.w - pad * 2;
  font(ctx, 600, 20, k);
  ctx.fillStyle = GOOD;
  if (ctx.measureText(text).width <= room) {
    ctx.fillText(text, r.x + pad, r.y + 88 * k);
    return;
  }
  font(ctx, 600, 19, k);
  wrap(ctx, text, room, 2).forEach((line, i) => ctx.fillText(line, r.x + pad, r.y + 86 * k + i * 23 * k));
}

/** The plan in one glance: what it costs, whether it fits, and what the other speeds would do. */
function drawRoutePanel(ctx, game, r, k) {
  const pad = 20 * k;
  const plan = game.plan;
  const flying = game.leg;
  const legs = plan.legs.length + (flying ? 1 : 0);
  ctx.textAlign = 'left';
  font(ctx, 700, 18, k);
  ctx.letterSpacing = `${Math.round(2 * k)}px`;
  ctx.fillStyle = LABEL;
  ctx.fillText(
    game.voyage.ended
      ? 'ROUTE · VOYAGE OVER'
      : `ROUTE · ${legs} LEG${legs === 1 ? '' : 'S'} · ${modeById(game.voyage.mode).label}`,
    r.x + pad,
    r.y + 28 * k,
  );
  ctx.letterSpacing = '0px';

  if (game.voyage.ended) {
    font(ctx, 700, 24, k);
    ctx.fillStyle = game.voyage.outcome === 'lattice' ? GOOD : WARN;
    ctx.fillText(game.voyage.outcome === 'lattice' ? 'THE LATTICE ANSWERED' : 'THE WINDOW CLOSED', r.x + pad, r.y + 60 * k);
    font(ctx, 600, 19, k);
    ctx.fillStyle = DIM;
    ctx.fillText('No legs left to fly.', r.x + pad, r.y + 88 * k);
    return;
  }

  if (plan.legs.length === 0) {
    font(ctx, 700, 22, k);
    ctx.fillStyle = DIM;
    ctx.fillText(flying ? 'Under way.' : 'No stops chosen.', r.x + pad, r.y + 62 * k);
    font(ctx, 600, 19, k);
    ctx.fillStyle = DIM;
    ctx.fillText(flying ? 'The drive is lit.' : 'Click places to plan a route.', r.x + pad, r.y + 90 * k);
    return;
  }

  // The total covers every leg the chart has a tag for, the one in flight included.
  const fuel = plan.fuel + (flying ? flying.fuel : 0);
  const days = plan.days + (flying ? flying.days : 0);
  font(ctx, 700, 24, k, MONO);
  ctx.fillStyle = plan.dryAt >= 0 ? WARN : INK;
  ctx.fillText(`${fuel.toFixed(1)} FUEL · ${days.toFixed(1)} d`, r.x + pad, r.y + 60 * k);

  font(ctx, 700, 20, k);
  if (plan.dryAt >= 0) {
    ctx.fillStyle = WARN;
    ctx.fillText(`TANK SHORT BY ${Math.ceil(-plan.legs[plan.dryAt].fuelAfter)} FUEL`, r.x + pad, r.y + 88 * k);
  } else if (plan.lateAt >= 0) {
    ctx.fillStyle = WARN;
    ctx.fillText(`WINDOW CLOSES ON LEG ${plan.lateAt + 1}`, r.x + pad, r.y + 88 * k);
  } else {
    ctx.fillStyle = GOOD;
    ctx.fillText(plan.endsVoyage ? 'This route ends at the Lattice.' : 'Tank and window both hold.', r.x + pad, r.y + 88 * k);
  }

  font(ctx, 600, 18, k, MONO);
  if (flying) {
    ctx.fillStyle = '#ff9a4d';
    ctx.fillText(`FLYING TO ${flying.name.toUpperCase()}`, r.x + pad, r.y + 112 * k);
    return;
  }
  // The same stops at the two speeds this plan is not using: slow buys fuel, fast buys days.
  const others = CONFIG.modes.filter((mode) => mode.id !== game.voyage.mode).map((mode) => {
    const priced = planRoute(game.voyage, game.ship, game.route, mode.id);
    return `${mode.label} ${priced.fuel.toFixed(0)}f/${priced.days.toFixed(0)}d`;
  });
  ctx.fillStyle = DIM;
  ctx.fillText(others.join(' · '), r.x + pad, r.y + 112 * k);
}

/** The last two finds, in the short form. */
function drawLog(ctx, game, r, k) {
  const pad = 20 * k;
  ctx.textAlign = 'left';
  font(ctx, 700, 18, k);
  ctx.letterSpacing = `${Math.round(2 * k)}px`;
  ctx.fillStyle = LABEL;
  ctx.fillText(`LOGBOOK · ${game.voyage.log.length} ENTRIES`, r.x + pad, r.y + 28 * k);
  ctx.letterSpacing = '0px';

  const entries = game.voyage.log.slice(-2).reverse();
  if (entries.length === 0) {
    font(ctx, 600, 19, k);
    ctx.fillStyle = DIM;
    ctx.fillText('Empty.', r.x + pad, r.y + 62 * k);
    return;
  }
  entries.forEach((entry, i) => {
    const y = r.y + (54 + i * 42) * k;
    font(ctx, 700, 20, k);
    ctx.fillStyle = INK;
    ctx.fillText(entry.title, r.x + pad, y);
    font(ctx, 600, 18, k);
    ctx.fillStyle = GOOD;
    ctx.fillText(entry.short || entry.site, r.x + pad, y + 20 * k);
  });
}

export function drawPosterHud(ctx, game, width, height) {
  const L = posterLayout(width, height);
  const { k } = L;
  // A soft shade under the bottom bar so the words hold against a bright planet.
  const shade = ctx.createLinearGradient(0, height - 190 * k, 0, height);
  shade.addColorStop(0, 'rgba(3,6,12,0)');
  shade.addColorStop(0.45, 'rgba(3,6,12,0.72)');
  shade.addColorStop(1, 'rgba(3,6,12,0.95)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, height - 190 * k, width, 190 * k);

  // One glass bar across the bottom, split into three columns by hairlines.
  const bar = { x: L.banner.x, y: L.banner.y, w: width - L.banner.x * 2, h: L.banner.h };
  ctx.fillStyle = 'rgba(6,11,20,0.80)';
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = Math.max(1, 1.5 * k);
  ctx.beginPath();
  ctx.roundRect(bar.x, bar.y, bar.w, bar.h, 12 * k);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = EDGE;
  ctx.fillRect(L.route.x - 6 * k, bar.y + 14 * k, Math.max(1, 1.5 * k), bar.h - 28 * k);
  ctx.fillRect(L.log.x - 6 * k, bar.y + 14 * k, Math.max(1, 1.5 * k), bar.h - 28 * k);

  drawTopBar(ctx, game, L, width);
  drawBanner(ctx, game, L.banner, k);
  drawRoutePanel(ctx, game, L.route, k);
  drawLog(ctx, game, L.log, k);
}
