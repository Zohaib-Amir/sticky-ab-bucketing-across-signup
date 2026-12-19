export interface Experiment {
  key: string;
  variants: readonly string[];
  /** Relative weight per variant. Defaults to an even split. */
  weights?: readonly number[];
}

const encoder = new TextEncoder();

function scramble(k: number): number {
  k = Math.imul(k, 0xcc9e2d51);
  k = (k << 15) | (k >>> 17);
  return Math.imul(k, 0x1b873593);
}

/** MurmurHash3 x86 32-bit over the UTF-8 bytes of `input`. Same output as mmh3 and most server libraries. */
export function murmur3(input: string, seed = 0): number {
  const bytes = encoder.encode(input);
  const tail = bytes.length & ~3;
  let h = seed | 0;
  for (let i = 0; i < tail; i += 4) {
    h ^= scramble(bytes[i] | (bytes[i + 1] << 8) | (bytes[i + 2] << 16) | (bytes[i + 3] << 24));
    h = (h << 13) | (h >>> 19);
    h = (Math.imul(h, 5) + 0xe6546b64) | 0;
  }
  let k = 0;
  switch (bytes.length & 3) {
    case 3:
      k ^= bytes[tail + 2] << 16;
    // falls through
    case 2:
      k ^= bytes[tail + 1] << 8;
    // falls through
    case 1:
      k ^= bytes[tail];
      h ^= scramble(k);
  }
  h ^= bytes.length;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Picks a variant from the bucketing ID alone, so the same ID always gets the same
 * variant on any device or server. The experiment key salts the hash, so two
 * experiments do not split visitors the same way.
 */
export function assignVariant(experiment: Experiment, bucketingId: string): string {
  const { variants } = experiment;
  const weights = experiment.weights ?? variants.map(() => 1);
  if (weights.length !== variants.length) throw new Error(`${experiment.key}: one weight per variant`);
  const total = weights.reduce((sum, w) => sum + w, 0);
  let point = (murmur3(`${experiment.key}:${bucketingId}`) / 2 ** 32) * total;
  for (let i = 0; i < variants.length; i++) {
    point -= weights[i];
    if (point < 0) return variants[i];
  }
  return variants[variants.length - 1];
}
