/** mulberry32: a small seeded PRNG, so a simulated run can be repeated exactly. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** A random 128-bit hex ID such as `anon-3f2a...`, drawn from `rand`. */
export function randomId(rand: () => number, prefix: string): string {
  let id = `${prefix}-`;
  for (let i = 0; i < 4; i++) id += Math.floor(rand() * 2 ** 32).toString(16).padStart(8, '0');
  return id;
}
