// Sunpatch Garden — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it
// to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds. */
export const STEP = 1 / 60;

/** A season lasts this many days; four seasons make one garden year. */
export const DAYS_PER_SEASON = 7;
export const TOTAL_DAYS = 28;

/** Coins at the start, and the goal that wins the year. */
export const START_COINS = 30;
export const GOAL_COINS = 250;

/** How many seeds of each crop the gardener starts with. */
export const START_SEEDS = 4;

/** Beds: three long beds, four plots in each. */
export const BEDS = 3;
export const PLOTS_PER_BED = 4;

/** Water: a plot's moisture (0-100) falls this much at the end of a day. */
export const MOISTURE_LOSS_PER_DAY = 45;

/** Chance a weed sprouts on an empty plot at the end of a day. */
export const WEED_CHANCE = 0.22;

/** Seconds a day lasts in real time when the gardener lets it run. */
export const DAY_SECONDS = 45;

export const PALETTE = {
  skyTop: '#8ec9ee',
  skyBottom: '#dff3c9',
  grass: '#7cb85c',
  grassDark: '#68a34e',
  bedWood: '#8a5a33',
  bedWoodDark: '#6f4525',
  soilDry: '#b98a56',
  soilWet: '#7a5230',
  soilReady: '#a06a3a',
  panel: '#fff8e7',
  panelEdge: '#c9a86a',
  text: '#2e3a24',
  muted: '#6b7a5e',
  gold: '#f2c94c',
  waterBlue: '#3aa7e0',
  red: '#d95f4b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'sunpatch-garden.best';
