// The crops and the seasons of Sunpatch Garden.
// Every crop has a home season: planted in season it grows one stage
// faster and sells for half as much again. That is the game's real
// choice — plant what is cheap now, or wait for what the season rewards.
export const SEASONS = [
  { id: 'spring', name: 'SPRING', colour: '#7ec850', bonus: 'lettuce' },
  { id: 'summer', name: 'SUMMER', colour: '#f2b63d', bonus: 'tomato' },
  { id: 'autumn', name: 'AUTUMN', colour: '#e07b39', bonus: 'pumpkin' },
  { id: 'winter', name: 'WINTER', colour: '#7fb3d5', bonus: 'carrot' },
];

export const CROPS = [
  {
    id: 'lettuce', name: 'Lettuce', season: 'spring',
    days: 2, seedPrice: 4, sellPrice: 5,
    leaf: '#5da83c', fruit: '#8fd35a', shape: 'head',
  },
  {
    id: 'pea', name: 'Peas', season: 'spring',
    days: 3, seedPrice: 5, sellPrice: 7,
    leaf: '#4e9a3a', fruit: '#7cc24e', shape: 'vine',
  },
  {
    id: 'tomato', name: 'Tomato', season: 'summer',
    days: 4, seedPrice: 6, sellPrice: 10,
    leaf: '#3f8f33', fruit: '#e2483a', shape: 'round',
  },
  {
    id: 'sunflower', name: 'Sunflower', season: 'summer',
    days: 3, seedPrice: 5, sellPrice: 8,
    leaf: '#4e9a3a', fruit: '#f2c94c', shape: 'tall',
  },
  {
    id: 'pumpkin', name: 'Pumpkin', season: 'autumn',
    days: 5, seedPrice: 7, sellPrice: 15,
    leaf: '#4e8f33', fruit: '#ef8f2e', shape: 'round',
  },
  {
    id: 'carrot', name: 'Carrot', season: 'winter',
    days: 2, seedPrice: 4, sellPrice: 6,
    leaf: '#3f8f33', fruit: '#ef8f2e', shape: 'root',
  },
];

/** The crop with this id, or null. */
export function cropById(id) {
  return CROPS.find((crop) => crop.id === id) ?? null;
}

/** The season of a day number (1-based, 1..28). */
export function seasonOfDay(day) {
  const index = Math.min(3, Math.floor((day - 1) / 7));
  return SEASONS[index];
}

/** True when this crop is in season on this day. */
export function isInSeason(crop, day) {
  return crop.season === seasonOfDay(day).id;
}

/** What one harvested crop sells for on this day. */
export function sellPriceOf(crop, day) {
  return isInSeason(crop, day) ? Math.ceil(crop.sellPrice * 1.5) : crop.sellPrice;
}

/** Days a crop needs to ripen on this day (in season: one day faster). */
export function daysToGrow(crop, day) {
  return Math.max(1, isInSeason(crop, day) ? crop.days - 1 : crop.days);
}
