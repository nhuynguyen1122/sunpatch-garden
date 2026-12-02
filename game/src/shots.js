// The screenshot scenes behind ?shot=start|play|harvest|end.
// Each one plays the real rules forward from a fresh garden for a fixed
// number of days, steered by a simple autopilot (plant the in-season
// crop, water everything, harvest what is ripe), so the frame is what a
// real game looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { CROPS, isInSeason } from './crops.js';
import { buySeed, clearWeed, endDay, harvestPlot, isRipe, plantSeed, waterPlot } from './state.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_DAYS = 0;
const PLAY_DAYS = 9;
const HARVEST_DAYS = 13;
const END_DAYS = 28;

/** One day of autopilot: plant, water, weed, harvest, then end the day. */
function autopilotDay(garden) {
  for (const plot of garden.plots) {
    if (plot.weed) clearWeed(garden, plot);
  }
  for (const plot of garden.plots) {
    if (plot.crop === null && !plot.weed) {
      const inSeason = CROPS.find((crop) => isInSeason(crop, garden.day) && garden.seeds[crop.id] > 0);
      const any = inSeason ?? CROPS.find((crop) => garden.seeds[crop.id] > 0);
      if (any) {
        garden.selectedCrop = any.id;
        garden.tool = 'seed';
        plantSeed(garden, plot);
      }
    }
  }
  for (const plot of garden.plots) waterPlot(garden, plot);
  for (const plot of garden.plots) {
    if (isRipe(plot)) harvestPlot(garden, plot);
  }
  // Top the seed pouch up so the next day can plant again.
  for (const crop of CROPS) {
    if (garden.seeds[crop.id] < 2 && garden.coins >= crop.seedPrice) buySeed(garden, crop.id);
  }
  return endDay(garden);
}

/**
 * Set `garden` to the named scene (start, play, harvest or end; any other
 * name is start) and return the screen to draw over it and the best score.
 * The watering can is always the tool in hand, so it shows in the frame.
 */
export function stageShot(name, garden) {
  garden.tool = 'water';
  if (name === 'start') {
    // A fresh garden with a few sprouts already showing, title over it.
    garden.selectedCrop = 'tomato';
    const first = garden.plots[0];
    garden.selectedCrop = 'lettuce';
    plantSeed(garden, first);
    waterPlot(garden, first);
    const second = garden.plots[5];
    garden.selectedCrop = 'sunflower';
    plantSeed(garden, second);
    waterPlot(garden, second);
    const third = garden.plots[9];
    garden.selectedCrop = 'carrot';
    plantSeed(garden, third);
    waterPlot(garden, third);
    garden.tool = 'water';
    garden.message = 'Welcome to Sunpatch Garden! Plant seeds, water them, harvest when ripe.';
    return { screen: SCREEN_TITLE, best: 0, mouse: { x: 640, y: 380 } };
  }
  const days = name === 'end' ? END_DAYS : name === 'harvest' ? HARVEST_DAYS : PLAY_DAYS;
  for (let day = 0; day < days; day += 1) {
    if (autopilotDay(garden) === 32) break;
  }
  // The watering can is the tool in hand for the camera.
  garden.tool = 'water';
  if (name === 'harvest') {
    // Leave the ripe crops standing for the camera instead of picking them.
    for (const plot of garden.plots) {
      if (plot.crop !== null && plot.stage < 3) plot.stage = 3;
    }
    garden.message = 'Ripe crops everywhere — harvest them before the day ends!';
    return { screen: SCREEN_PLAY, best: garden.coins, mouse: { x: 1000, y: 612 } };
  }
  if (garden.yearOver) {
    return { screen: SCREEN_OVER, best: garden.coins, mouse: { x: 640, y: 380 } };
  }
  garden.message = `Day ${garden.day} of 28 — the garden is growing. Water anything thirsty.`;
  return { screen: SCREEN_PLAY, best: garden.coins, mouse: { x: 1000, y: 612 } };
}
