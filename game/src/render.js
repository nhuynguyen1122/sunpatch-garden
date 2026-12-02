// The renderer: every pixel of Sunpatch Garden, drawn on one canvas.
// Layout (logical 1280x720): a top bar, the season calendar, the seed
// pouch and harvest basket on the left, three beds in the middle, the
// tools and the watering can on the right, and the message bar below.
import { FIELD, PALETTE, FONT, TOTAL_DAYS, DAYS_PER_SEASON, GOAL_COINS } from './config.js';
import { CROPS, SEASONS, cropById, isInSeason, sellPriceOf, seasonOfDay } from './crops.js';
import { basketValue, isRipe, plotCrop, ripeCount } from './state.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export const GARDEN = { x: 232, y: 116, width: 816, height: 504 };
export const BED_HEIGHT = 152;
export const BED_GAP = 16;

/** The rectangle of one plot (bed 0-2, slot 0-3) on the canvas. */
export function plotRect(bed, slot) {
  const bedX = GARDEN.x;
  const bedY = GARDEN.y + bed * (BED_HEIGHT + BED_GAP);
  const innerW = GARDEN.width - 20;
  const plotW = (innerW - 3 * 8) / 4;
  return {
    x: bedX + 10 + slot * (plotW + 8),
    y: bedY + 10,
    width: plotW,
    height: BED_HEIGHT - 20,
  };
}

/** The rectangle of one seed row in the left pouch (index 0-5). */
export function seedRowRect(index) {
  return { x: 16, y: 168 + index * 46, width: 200, height: 42 };
}

/** The rectangle of one tool button in the right panel (index 0-3). */
export function toolRect(index) {
  return { x: 1064, y: 236 + index * 52, width: 200, height: 46 };
}

/** The End Day button. */
export function endDayRect() {
  return { x: 1064, y: 452, width: 200, height: 44 };
}

/** The Buy button beside one seed row. */
export function buyRect(index) {
  const row = seedRowRect(index);
  return { x: row.x + row.width - 46, y: row.y + 7, width: 40, height: 28 };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, colour, align = 'left', bold = false) {
  ctx.fillStyle = colour;
  ctx.font = `${bold ? '700' : '400'} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

/** A watering can, drawn from shapes: body, spout, handle, drops. */
export function drawWateringCan(ctx, x, y, scale, tilt = -0.25) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#3aa7e0';
  roundRect(ctx, -26, -14, 52, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#2b8bc2';
  ctx.fillRect(-26, 8, 52, 12);
  // Spout, tipped down to the left.
  ctx.beginPath();
  ctx.moveTo(-24, -6);
  ctx.lineTo(-46, -22);
  ctx.lineTo(-42, -12);
  ctx.lineTo(-22, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7cc7ee';
  ctx.beginPath();
  ctx.arc(-47, -23, 7, 0, Math.PI * 2);
  ctx.fill();
  // Handle.
  ctx.strokeStyle = '#2b8bc2';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(28, 2, 14, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  // Drops.
  ctx.fillStyle = '#7cc7ee';
  for (const [dx, dy] of [[-52, -8], [-58, 2], [-48, 8]]) {
    ctx.beginPath();
    ctx.arc(dx, dy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** One crop at one growth stage, drawn from shapes at (cx, cy). */
export function drawCrop(ctx, crop, stage, cx, cy, size) {
  const s = size / 60;
  if (stage === 0) {
    ctx.fillStyle = '#e8d9a8';
    for (const [dx, dy] of [[-8, 2], [0, -2], [8, 3]]) {
      ctx.beginPath();
      ctx.arc(cx + dx * s, cy + dy * s, 3.5 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  // Stem.
  ctx.strokeStyle = crop.leaf;
  ctx.lineWidth = 4 * s;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 14 * s);
  ctx.lineTo(cx, cy - (stage === 1 ? 6 : stage === 2 ? 16 : 22) * s);
  ctx.stroke();
  // Leaves.
  ctx.fillStyle = crop.leaf;
  const leafY = cy - (stage === 1 ? 4 : 14) * s;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + dir * 10 * s, leafY, 11 * s, 5 * s, dir * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (stage === 1) return;
  // A fuller bush at stage 2.
  if (stage === 2) {
    ctx.beginPath();
    ctx.arc(cx, cy - 8 * s, 13 * s, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // Ripe: the fruit, in the crop's own shape and colour.
  ctx.fillStyle = crop.fruit;
  if (crop.shape === 'tall') {
    ctx.beginPath();
    ctx.arc(cx, cy - 30 * s, 12 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a5a20';
    ctx.beginPath();
    ctx.arc(cx, cy - 30 * s, 5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = crop.fruit;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * 15 * s, cy - 30 * s + Math.sin(a) * 15 * s, 7 * s, 3.5 * s, a, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (crop.shape === 'head') {
    ctx.beginPath();
    ctx.arc(cx, cy - 14 * s, 15 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a8e07a';
    ctx.beginPath();
    ctx.arc(cx - 4 * s, cy - 18 * s, 8 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (crop.shape === 'vine') {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 20 * s);
    ctx.quadraticCurveTo(cx - 16 * s, cy - 34 * s, cx - 6 * s, cy - 44 * s);
    ctx.stroke();
    for (const [dx, dy] of [[-12, -26], [4, -34], [-4, -44]]) {
      ctx.beginPath();
      ctx.arc(cx + dx * s, cy + dy * s, 6 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (crop.shape === 'root') {
    ctx.beginPath();
    ctx.moveTo(cx - 8 * s, cy - 6 * s);
    ctx.lineTo(cx + 8 * s, cy - 6 * s);
    ctx.lineTo(cx, cy + 18 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = crop.leaf;
    for (const dir of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + dir * 7 * s, cy - 12 * s, 4 * s, 10 * s, dir * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (const [dx, dy, r] of [[-9, -18, 8], [9, -24, 8], [0, -12, 7]]) {
      ctx.beginPath();
      ctx.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCalendar(ctx, garden) {
  const x0 = 16;
  const y0 = 60;
  const w = 1248;
  const cellW = w / TOTAL_DAYS;
  const cellH = 40;
  for (let season = 0; season < 4; season += 1) {
    const sx = x0 + season * DAYS_PER_SEASON * cellW;
    ctx.fillStyle = SEASONS[season].colour;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(sx, y0, DAYS_PER_SEASON * cellW, cellH);
    ctx.globalAlpha = 1;
    text(ctx, SEASONS[season].name, sx + 6, y0 + 16, 11, PALETTE.text, 'left', true);
    text(ctx, `★ ${cropById(SEASONS[season].bonus).name}`, sx + 6, y0 + 32, 11, PALETTE.text);
  }
  for (let day = 1; day <= TOTAL_DAYS; day += 1) {
    const cx = x0 + (day - 1) * cellW;
    ctx.strokeStyle = 'rgba(46,58,36,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx, y0, cellW, cellH);
    if (day === garden.day) {
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(cx, y0 + cellH - 5, cellW, 5);
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.strokeRect(cx + 1, y0 + 1, cellW - 2, cellH - 2);
    }
    if (day < garden.day) {
      ctx.fillStyle = 'rgba(46,58,36,0.18)';
      ctx.fillRect(cx, y0, cellW, cellH);
    }
  }
  text(ctx, `DAY ${garden.day} / ${TOTAL_DAYS}  •  ${seasonOfDay(garden.day).name}`, 16, 52, 13, PALETTE.text, 'left', true);
}

function drawSeedPouch(ctx, garden) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 16, 116, 200, 300, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'SEED POUCH', 26, 140, 14, PALETTE.text, 'left', true);
  text(ctx, 'click a seed, then a plot', 26, 156, 10, PALETTE.muted);
  CROPS.forEach((crop, index) => {
    const row = seedRowRect(index);
    const selected = garden.selectedCrop === crop.id && garden.tool === 'seed';
    ctx.fillStyle = selected ? '#ffe9a8' : '#f3e8c8';
    roundRect(ctx, row.x, row.y, row.width, row.height, 7);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    drawCrop(ctx, crop, 3, row.x + 22, row.y + 26, 34);
    const inSeason = isInSeason(crop, garden.day);
    text(ctx, `${crop.name}${inSeason ? ' ★' : ''}`, row.x + 44, row.y + 17, 13, PALETTE.text, 'left', true);
    text(ctx, `${crop.days}d  •  ${crop.seedPrice}c`, row.x + 44, row.y + 33, 11, PALETTE.muted);
    text(ctx, `x${garden.seeds[crop.id]}`, row.x + row.width - 52, row.y + 26, 14, PALETTE.text, 'right', true);
    const buy = buyRect(index);
    ctx.fillStyle = garden.coins >= crop.seedPrice ? '#5da83c' : '#9aa78f';
    roundRect(ctx, buy.x, buy.y, buy.width, buy.height, 6);
    ctx.fill();
    text(ctx, '+1', buy.x + buy.width / 2, buy.y + 19, 12, '#ffffff', 'center', true);
  });
  // Harvest basket, under the pouch.
  const by = 428;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 16, by, 200, 192, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  text(ctx, 'HARVEST BASKET', 26, by + 24, 14, PALETTE.text, 'left', true);
  let hy = by + 46;
  let any = false;
  for (const crop of CROPS) {
    if (garden.harvest[crop.id] > 0) {
      any = true;
      drawCrop(ctx, crop, 3, 34, hy + 2, 24);
      text(ctx, `${crop.name} x${garden.harvest[crop.id]}`, 52, hy + 8, 12, PALETTE.text);
      text(ctx, `${garden.harvest[crop.id] * sellPriceOf(crop, garden.day)}c`, 206, hy + 8, 12, PALETTE.text, 'right', true);
      hy += 18;
    }
  }
  if (!any) text(ctx, 'Nothing picked yet —', 26, by + 52, 12, PALETTE.muted);
  if (!any) text(ctx, 'harvest a ripe crop!', 26, by + 70, 12, PALETTE.muted);
  text(ctx, `Today's basket: ${basketValue(garden)}c`, 26, by + 168, 12, PALETTE.text, 'left', true);
  const harvestedTotal = Object.values(garden.harvest).reduce((sum, count) => sum + count, 0);
  text(ctx, `Harvested: ${harvestedTotal} crops`, 26, by + 186, 12, PALETTE.text, 'left', true);
}

function drawRightPanel(ctx, garden, time) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 1064, 116, 200, 504, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'IN HAND', 1074, 140, 14, PALETTE.text, 'left', true);
  // The watering can, held and tipped, with animated drops.
  drawWateringCan(ctx, 1164, 178, 1.15, -0.3 + Math.sin(time * 2) * 0.05);
  const toolName = { seed: 'Seeds', water: 'Watering can', harvest: 'Harvest basket', weed: 'Weed puller' }[garden.tool];
  text(ctx, toolName, 1164, 214, 13, PALETTE.text, 'center', true);
  const tools = [
    ['1  Seeds', 'seed'],
    ['2  Water', 'water'],
    ['3  Harvest', 'harvest'],
    ['4  Weeds', 'weed'],
  ];
  tools.forEach(([label, id], index) => {
    const rect = toolRect(index);
    const selected = garden.tool === id;
    ctx.fillStyle = selected ? '#bfe3f5' : '#eef3e2';
    roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 8);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = PALETTE.waterBlue;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    text(ctx, label, rect.x + 14, rect.y + 29, 14, PALETTE.text, 'left', true);
  });
  const end = endDayRect();
  ctx.fillStyle = '#5da83c';
  roundRect(ctx, end.x, end.y, end.width, end.height, 8);
  ctx.fill();
  text(ctx, 'END DAY  (Space)', end.x + end.width / 2, end.y + 29, 14, '#ffffff', 'center', true);
  text(ctx, `Ripe now: ${ripeCount(garden)}`, 1074, 528, 13, PALETTE.text);
  text(ctx, `Goal: ${GOAL_COINS} coins`, 1074, 550, 13, PALETTE.text);
  const progress = Math.min(1, garden.coins / GOAL_COINS);
  ctx.fillStyle = '#dfe8d2';
  roundRect(ctx, 1074, 560, 180, 12, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  roundRect(ctx, 1074, 560, 180 * progress, 12, 6);
  ctx.fill();
  text(ctx, 'M mute  •  H help', 1074, 600, 11, PALETTE.muted);
}

function drawBeds(ctx, garden, mouse, time) {
  for (let bed = 0; bed < 3; bed += 1) {
    const bedY = GARDEN.y + bed * (BED_HEIGHT + BED_GAP);
    ctx.fillStyle = PALETTE.bedWood;
    roundRect(ctx, GARDEN.x, bedY, GARDEN.width, BED_HEIGHT, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.bedWoodDark;
    roundRect(ctx, GARDEN.x, bedY + BED_HEIGHT - 12, GARDEN.width, 12, 6);
    ctx.fill();
    for (let slot = 0; slot < 4; slot += 1) {
      const plot = garden.plots[bed * 4 + slot];
      const rect = plotRect(bed, slot);
      const wet = plot.moisture >= 50;
      ctx.fillStyle = wet ? PALETTE.soilWet : PALETTE.soilDry;
      roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 8);
      ctx.fill();
      // Moisture dots.
      ctx.fillStyle = wet ? '#7cc7ee' : '#d9c49a';
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(rect.x + 18 + i * 14, rect.y + rect.height - 12, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      const crop = plotCrop(plot);
      if (crop) {
        drawCrop(ctx, crop, plot.stage, rect.x + rect.width / 2, rect.y + rect.height / 2 + 18, 72);
        if (isRipe(plot)) {
          ctx.fillStyle = PALETTE.gold;
          roundRect(ctx, rect.x + rect.width / 2 - 34, rect.y + 8, 68, 20, 10);
          ctx.fill();
          text(ctx, 'RIPE!', rect.x + rect.width / 2, rect.y + 22, 12, PALETTE.text, 'center', true);
        } else {
          text(ctx, `${crop.name}  ${plot.stage}/3`, rect.x + rect.width / 2, rect.y + 22, 12, '#fff8e7', 'center', true);
        }
      } else {
        text(ctx, 'empty soil', rect.x + rect.width / 2, rect.y + rect.height / 2, 13, 'rgba(255,248,231,0.75)', 'center');
      }
      if (plot.weed) {
        ctx.strokeStyle = '#3f7a2e';
        ctx.lineWidth = 3;
        for (const dx of [-14, 0, 14]) {
          ctx.beginPath();
          ctx.moveTo(rect.x + rect.width / 2 + dx, rect.y + rect.height - 14);
          ctx.quadraticCurveTo(rect.x + rect.width / 2 + dx - 6, rect.y + rect.height - 34, rect.x + rect.width / 2 + dx, rect.y + rect.height - 44);
          ctx.stroke();
        }
        text(ctx, 'WEED!', rect.x + rect.width / 2, rect.y + rect.height - 52, 11, '#ffe9a8', 'center', true);
      }
      // Hover highlight.
      if (mouse && mouse.x >= rect.x && mouse.x <= rect.x + rect.width && mouse.y >= rect.y && mouse.y <= rect.y + rect.height) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 8);
        ctx.stroke();
      }
    }
  }
  // A butterfly drifts over the beds.
  const bx = GARDEN.x + 120 + Math.sin(time * 0.7) * 60;
  const by = GARDEN.y + 60 + Math.cos(time * 1.1) * 14;
  ctx.fillStyle = '#f2a6c8';
  ctx.beginPath();
  ctx.ellipse(bx - 6, by, 8, 5, -0.4, 0, Math.PI * 2);
  ctx.ellipse(bx + 6, by, 8, 5, 0.4, 0, Math.PI * 2);
  ctx.fill();
}

/** Paint one frame of the game. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function draw(state, screen, best, mouse, time, showHelp) {
    const { width, height } = FIELD;
    const scaleX = canvas.width / width;
    const scaleY = canvas.height / height;
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    // Sky and grass.
    const sky = ctx.createLinearGradient(0, 0, 0, 720);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.5, PALETTE.skyBottom);
    sky.addColorStop(0.5, PALETTE.grass);
    sky.addColorStop(1, PALETTE.grassDark);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    // Top bar.
    ctx.fillStyle = 'rgba(255,248,231,0.92)';
    ctx.fillRect(0, 0, width, 52);
    text(ctx, 'SUNPATCH GARDEN', 16, 34, 24, PALETTE.text, 'left', true);
    text(ctx, `Coins: ${state.coins}c`, 640, 34, 20, PALETTE.text, 'center', true);
    text(ctx, `Best: ${best}c`, 1264, 34, 16, PALETTE.muted, 'right', true);
    drawCalendar(ctx, state);
    drawSeedPouch(ctx, state);
    drawBeds(ctx, state, mouse, time);
    drawRightPanel(ctx, state, time);
    // Message bar.
    ctx.fillStyle = 'rgba(46,58,36,0.88)';
    roundRect(ctx, 16, 636, 1248, 68, 10);
    ctx.fill();
    text(ctx, state.message, 32, 664, 15, '#fff8e7');
    text(ctx, 'Click a plot with the tool in hand  •  1-4 tools  •  Space ends the day  •  H help', 32, 690, 12, '#cfe3b8');
    // The watering can follows the mouse over the garden.
    if (mouse && state.tool === 'water' && screen === SCREEN_PLAY) {
      drawWateringCan(ctx, mouse.x, mouse.y - 8, 0.55, -0.35);
    }
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(30,45,25,0.55)';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = PALETTE.panel;
      roundRect(ctx, 340, 150, 600, 420, 16);
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = 3;
      ctx.stroke();
      text(ctx, 'SUNPATCH GARDEN', 640, 210, 36, PALETTE.text, 'center', true);
      text(ctx, 'A year in your own garden', 640, 244, 17, PALETTE.muted, 'center');
      text(ctx, 'Plant seeds in the beds. Water them', 640, 300, 16, PALETTE.text, 'center');
      text(ctx, 'every day. Harvest when ripe and', 640, 326, 16, PALETTE.text, 'center');
      text(ctx, 'earn 250 coins before Day 28 ends.', 640, 352, 16, PALETTE.text, 'center');
      text(ctx, 'In-season crops grow faster', 640, 390, 15, '#3f8f33', 'center', true);
      text(ctx, 'and sell for half as much again.', 640, 414, 15, '#3f8f33', 'center', true);
      text(ctx, 'Click or press Space to start', 640, 500, 18, PALETTE.text, 'center', true);
      text(ctx, 'Mouse + keyboard  •  1-4 tools  •  Space ends the day', 640, 532, 13, PALETTE.muted, 'center');
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(30,45,25,0.5)';
      ctx.fillRect(0, 0, width, height);
      text(ctx, 'PAUSED', 640, 360, 48, '#ffffff', 'center', true);
      text(ctx, 'Press Space or click to carry on', 640, 400, 16, '#ffffff', 'center');
    }
    if (screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(30,45,25,0.55)';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = PALETTE.panel;
      roundRect(ctx, 340, 180, 600, 360, 16);
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = 3;
      ctx.stroke();
      text(ctx, state.won ? 'THE GARDEN THRIVES!' : 'THE YEAR IS OVER', 640, 250, 32, PALETTE.text, 'center', true);
      text(ctx, `You earned ${state.coins} coins in 28 days.`, 640, 300, 18, PALETTE.text, 'center');
      text(ctx, state.won ? 'Goal reached: 250 coins!' : 'Goal was 250 coins — try a new year.', 640, 332, 16, state.won ? '#3f8f33' : PALETTE.muted, 'center', true);
      text(ctx, `Best: ${best} coins`, 640, 372, 16, PALETTE.text, 'center');
      text(ctx, 'Click or press Space to play again', 640, 470, 18, PALETTE.text, 'center', true);
    }
    if (showHelp && screen === SCREEN_PLAY) {
      ctx.fillStyle = 'rgba(30,45,25,0.6)';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = PALETTE.panel;
      roundRect(ctx, 340, 140, 600, 440, 16);
      ctx.fill();
      text(ctx, 'HOW TO PLAY', 640, 190, 28, PALETTE.text, 'center', true);
      const lines = [
        '1  Seeds — pick a crop in the pouch, click an empty plot.',
        '2  Water — click a plot to soak it. Crops only grow',
        '      when watered. Soil dries out each day.',
        '3  Harvest — click a ripe crop (RIPE!) to pick it.',
        '4  Weeds — pull weeds or the crop stops growing.',
        '',
        'End the day (Space) to grow watered crops.',
        'Crops in season (★ on the calendar) grow one day',
        'faster and sell for half as much again.',
        'Buy more seeds with the +1 buttons. Reach 250',
        'coins by Day 28 to win the year.',
      ];
      lines.forEach((line, i) => text(ctx, line, 380, 230 + i * 26, 15, PALETTE.text));
      text(ctx, 'Press H to close', 640, 540, 14, PALETTE.muted, 'center');
    }
  }
  return { draw };
}
