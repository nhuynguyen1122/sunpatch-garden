// A tiny seeded random source, so a screenshot scene always replays the
// same garden: the same seed gives the same weeds, the same weather.
/** Mulberry32: a small, fast seeded generator. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one item from `items` using `random`. */
export function pickRandom(random, items) {
  return items[Math.floor(random() * items.length)];
}
