// Boot and the one loop: input is read every frame, the garden advances
// when the gardener ends a day, and the renderer paints what is there.
// The game moves between four screens: title, play, paused and year over.
//
// ?seed=N fixes the garden's weeds and weather. ?shot=start|play|harvest|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createGarden, resetGarden, buySeed, clearWeed, endDay, harvestPlot, plantSeed, waterPlot, EVENT_DAY_ENDED, EVENT_HARVESTED, EVENT_PLANTED, EVENT_WATERED, EVENT_WEED_CLEARED, EVENT_YEAR_OVER } from './state.js';
import { createInput, takeActions, toolForKey, ACTION_END_DAY, ACTION_HELP, ACTION_MUTE } from './input.js';
import { createSound } from './sound.js';
import { createRenderer, plotRect, seedRowRect, buyRect, toolRect, endDayRect, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { cropById } from './crops.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const garden = createGarden(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, garden);
  let painted = 0;
  function paint() {
    renderer.draw(garden, scene.screen, scene.best, scene.mouse, 1.2, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let showHelp = false;
  let time = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetGarden(garden);
    screen = SCREEN_PLAY;
    showHelp = false;
    announce('Playing. Plant seeds, water them, harvest when ripe.');
  }

  function endYear() {
    screen = SCREEN_OVER;
    if (garden.coins > best) {
      best = garden.coins;
      saveBest(best);
    }
    announce(`Year over. ${garden.coins} coins. Best ${best}.`);
  }

  /** Apply the tool in hand to the plot under the click, if any. */
  function useToolAt(x, y) {
    for (let bed = 0; bed < 3; bed += 1) {
      for (let slot = 0; slot < 4; slot += 1) {
        const rect = plotRect(bed, slot);
        if (x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height) {
          const plot = garden.plots[bed * 4 + slot];
          let event = 0;
          if (garden.tool === 'seed') event = plantSeed(garden, plot);
          else if (garden.tool === 'water') event = waterPlot(garden, plot);
          else if (garden.tool === 'harvest') event = harvestPlot(garden, plot);
          else if (garden.tool === 'weed') event = clearWeed(garden, plot);
          if (event & EVENT_PLANTED) sound.plant();
          if (event & EVENT_WATERED) sound.water();
          if (event & EVENT_HARVESTED) sound.harvest();
          if (event & EVENT_WEED_CLEARED) sound.weed();
          if (event === 0) garden.message = garden.tool === 'seed'
            ? 'That plot is taken, or you are out of that seed — buy more below.'
            : garden.tool === 'harvest'
              ? 'Nothing ripe there yet. Wait for RIPE!'
              : garden.tool === 'weed'
                ? 'No weed there.'
                : garden.message;
          return true;
        }
      }
    }
    return false;
  }

  /** Handle a click on the panels (seed rows, buy buttons, tools, End Day). */
  function usePanelAt(x, y) {
    for (let index = 0; index < 6; index += 1) {
      const buy = buyRect(index);
      if (x >= buy.x && x <= buy.x + buy.width && y >= buy.y && y <= buy.y + buy.height) {
        const crop = cropById(['lettuce', 'pea', 'tomato', 'sunflower', 'pumpkin', 'carrot'][index]);
        if (buySeed(garden, crop.id)) sound.plant();
        return true;
      }
      const row = seedRowRect(index);
      if (x >= row.x && x <= row.x + row.width && y >= row.y && y <= row.y + row.height) {
        const crop = cropById(['lettuce', 'pea', 'tomato', 'sunflower', 'pumpkin', 'carrot'][index]);
        garden.selectedCrop = crop.id;
        garden.tool = 'seed';
        garden.message = `${crop.name} selected — click an empty plot to plant it.`;
        return true;
      }
    }
    const tools = ['seed', 'water', 'harvest', 'weed'];
    for (let index = 0; index < 4; index += 1) {
      const rect = toolRect(index);
      if (x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height) {
        garden.tool = tools[index];
        garden.message = `Tool in hand: ${tools[index]}.`;
        return true;
      }
    }
    const end = endDayRect();
    if (x >= end.x && x <= end.x + end.width && y >= end.y && y <= end.y + end.height) {
      finishDay();
      return true;
    }
    return false;
  }

  function finishDay() {
    const event = endDay(garden);
    sound.day();
    if (event & EVENT_YEAR_OVER) endYear();
    else if (event & EVENT_DAY_ENDED) announce(`Day ${garden.day}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    time += dt;
    const { actions, click } = takeActions(input);
    for (const key of input.keys) {
      const tool = toolForKey(key);
      if (tool) {
        garden.tool = tool;
        input.keys.delete(key);
      }
    }
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      garden.message = muted ? 'Sound off.' : 'Sound on.';
    }
    if (actions & ACTION_HELP) showHelp = !showHelp;
    if (actions & ACTION_END_DAY && screen === SCREEN_PLAY && !showHelp) finishDay();
    if (click) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
      } else if (screen === SCREEN_PLAY && !showHelp) {
        // Scale the click from canvas pixels back to logical coordinates.
        const logical = { x: click.x * (1280 / canvas.width), y: click.y * (720 / canvas.height) };
        if (!usePanelAt(logical.x, logical.y)) useToolAt(logical.x, logical.y);
      } else if (showHelp) {
        showHelp = false;
      }
    }
    if (actions & ACTION_END_DAY && screen === SCREEN_TITLE) startGame();
    if (actions & ACTION_END_DAY && screen === SCREEN_OVER) startGame();
    renderer.draw(garden, screen, best, { x: input.mouseX * (1280 / canvas.width), y: input.mouseY * (720 / canvas.height) }, time, showHelp);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunpatch Garden. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
