// A small seeded generator, so the star field, the planets and the balance tool all draw the
// same sky every time the page opens.

export function makeRandom(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (p) => next() < p,
  };
}

// A repeating value noise on a lattice that wraps every `period` cells along x, so a texture
// mapped around a sphere has no seam.
export function makeNoise(seed, period) {
  const rand = makeRandom(seed);
  const size = 256;
  const table = new Float32Array(size * size);
  for (let i = 0; i < table.length; i++) table[i] = rand.next();
  const at = (ix, iy) => table[((iy & 255) << 8) | (((ix % period) + period) % period & 255)];
  const smooth = (t) => t * t * (3 - 2 * t);
  const sample = (x, y) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = smooth(x - ix);
    const fy = smooth(y - iy);
    const a = at(ix, iy);
    const b = at(ix + 1, iy);
    const c = at(ix, iy + 1);
    const d = at(ix + 1, iy + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  const fbm = (x, y, octaves = 4) => {
    let sum = 0;
    let weight = 0.5;
    let amp = 0.5;
    let freq = 1;
    for (let o = 0; o < octaves; o++) {
      sum += amp * sample(x * freq, y * freq);
      weight += amp;
      amp *= 0.5;
      freq *= 2;
    }
    return sum / weight;
  };
  return { sample, fbm };
}
