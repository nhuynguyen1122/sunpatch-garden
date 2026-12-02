// The garden's state: beds, plots, seeds, harvest, coins and the calendar.
// A plot is empty, or holds one crop with a growth stage (0 seed, 1 sprout,
// 2 growing, 3 ripe), a moisture level, and maybe a weed.
import { BEDS, PLOTS_PER_BED, START_COINS, START_SEEDS, TOTAL_DAYS, WEED_CHANCE, MOISTURE_LOSS_PER_DAY, GOAL_COINS } from './config.js';
import { CROPS, cropById, daysToGrow, isInSeason, sellPriceOf } from './crops.js';

export const TOOL_SEED = 'seed';
export const TOOL_WATER = 'water';
export const TOOL_HARVEST = 'harvest';
export const TOOL_WEED = 'weed';

export const EVENT_NONE = 0;
export const EVENT_PLANTED = 1;
export const EVENT_WATERED = 2;
export const EVENT_HARVESTED = 4;
export const EVENT_WEED_CLEARED = 8;
export const EVENT_DAY_ENDED = 16;
export const EVENT_YEAR_OVER = 32;

/** A fresh garden: three beds, four plots each, seeds in the pouch. */
export function createGarden(random) {
  const plots = [];
  for (let bed = 0; bed < BEDS; bed += 1) {
    for (let slot = 0; slot < PLOTS_PER_BED; slot += 1) {
      plots.push({ bed, slot, crop: null, stage: 0, moisture: 40, weed: false, growth: 0 });
    }
  }
  const seeds = {};
  const harvest = {};
  const todayHarvest = {};
  for (const crop of CROPS) {
    seeds[crop.id] = START_SEEDS;
    harvest[crop.id] = 0;
    todayHarvest[crop.id] = 0;
  }
  return {
    random,
    plots,
    seeds,
    harvest,
    todayHarvest,
    coins: START_COINS,
    day: 1,
    tool: TOOL_WATER,
    selectedCrop: 'tomato',
    message: 'Welcome to Sunpatch Garden! Plant seeds, water them, harvest when ripe.',
    yearOver: false,
    won: false,
    earned: 0,
  };
}

/** Reset a garden to day 1, keeping its random source. */
export function resetGarden(garden) {
  const fresh = createGarden(garden.random);
  Object.assign(garden, fresh);
}

/** A plot's crop definition, or null when it is empty. */
export function plotCrop(plot) {
  return plot.crop ? cropById(plot.crop) : null;
}

/** True when a plot's crop is ripe and ready to pick. */
export function isRipe(plot) {
  return plot.crop !== null && plot.stage >= 3;
}

/** Plant the selected crop in an empty plot. Returns an event flag. */
export function plantSeed(garden, plot) {
  const crop = cropById(garden.selectedCrop);
  if (!crop || plot.crop !== null || garden.seeds[crop.id] <= 0) return EVENT_NONE;
  garden.seeds[crop.id] -= 1;
  plot.crop = crop.id;
  plot.stage = 0;
  plot.growth = 0;
  plot.moisture = Math.max(plot.moisture, 30);
  garden.message = `Planted ${crop.name}. Water it every day so it grows.`;
  return EVENT_PLANTED;
}

/** Water a plot: its soil is soaked through. */
export function waterPlot(garden, plot) {
  if (plot.moisture >= 100) {
    garden.message = 'That soil is already soaked.';
    return EVENT_NONE;
  }
  plot.moisture = 100;
  garden.message = plot.crop ? `Watered the ${plotCrop(plot).name}.` : 'Watered the soil. Plant a seed here!';
  return EVENT_WATERED;
}

/** Pick a ripe crop into the harvest basket (sold at the end of the day). */
export function harvestPlot(garden, plot) {
  const crop = plotCrop(plot);
  if (!crop || !isRipe(plot)) return EVENT_NONE;
  garden.harvest[crop.id] += 1;
  garden.todayHarvest[crop.id] += 1;
  plot.crop = null;
  plot.stage = 0;
  plot.growth = 0;
  garden.message = `Picked ${crop.name} into the basket — sold at the end of the day.`;
  return EVENT_HARVESTED;
}

/** Pull a weed out of a plot. */
export function clearWeed(garden, plot) {
  if (!plot.weed) return EVENT_NONE;
  plot.weed = false;
  garden.message = 'Weed pulled. The crop can breathe again.';
  return EVENT_WEED_CLEARED;
}

/** Buy one seed of a crop, if the gardener can afford it. */
export function buySeed(garden, cropId) {
  const crop = cropById(cropId);
  if (!crop || garden.coins < crop.seedPrice) return false;
  garden.coins -= crop.seedPrice;
  garden.seeds[crop.id] += 1;
  garden.message = `Bought a ${crop.name} seed for ${crop.seedPrice} coins.`;
  return true;
}

/** Sell today's basket at once (the cumulative harvest count stays). */
export function sellBasket(garden) {
  let total = 0;
  for (const crop of CROPS) {
    total += garden.todayHarvest[crop.id] * sellPriceOf(crop, garden.day);
    garden.todayHarvest[crop.id] = 0;
  }
  return total;
}

/** End the day: crops grow if they were watered, soil dries, weeds sprout,
 * and the harvest basket is sold at the market. */
export function endDay(garden) {
  if (garden.yearOver) return EVENT_YEAR_OVER;
  for (const plot of garden.plots) {
    if (plot.crop !== null) {
      const crop = plotCrop(plot);
      if (plot.moisture >= 50 && !plot.weed) {
        plot.growth += 1;
        const needed = daysToGrow(crop, garden.day);
        plot.stage = plot.growth >= needed ? 3 : plot.growth >= Math.ceil((needed * 2) / 3) ? 2 : 1;
      } else if (plot.weed) {
        garden.message = 'A weed is choking a crop — pull it out!';
      }
    } else if (!plot.weed && garden.random() < WEED_CHANCE) {
      plot.weed = true;
    }
    plot.moisture = Math.max(0, plot.moisture - MOISTURE_LOSS_PER_DAY);
  }
  const sold = sellBasket(garden);
  garden.coins += sold;
  garden.earned += sold;
  garden.day += 1;
  if (garden.day > TOTAL_DAYS) {
    garden.day = TOTAL_DAYS;
    garden.yearOver = true;
    garden.won = garden.coins >= GOAL_COINS;
    garden.message = garden.won
      ? `Year complete — ${garden.coins} coins! Sunpatch Garden thrives.`
      : `Year complete — ${garden.coins} coins. The garden needs one more season.`;
    return EVENT_YEAR_OVER;
  }
  garden.message = sold > 0
    ? `Day ${garden.day} of ${TOTAL_DAYS}. Sold the basket for ${sold} coins.`
    : `Day ${garden.day} of ${TOTAL_DAYS}. Water anything thirsty.`;
  return EVENT_DAY_ENDED;
}

/** Total coins today's basket would fetch if sold today. */
export function basketValue(garden) {
  let total = 0;
  for (const crop of CROPS) total += garden.todayHarvest[crop.id] * sellPriceOf(crop, garden.day);
  return total;
}

/** How many crops are ripe right now. */
export function ripeCount(garden) {
  return garden.plots.filter(isRipe).length;
}
