import { describe, expect, it } from 'vitest';
import { assignVariant, murmur3, type Experiment } from '../src/hash';
import { mulberry32, randomId } from '../src/random';

const EXPERIMENT: Experiment = { key: 'split-check', variants: ['control', 'treatment'] };

const rand = mulberry32(1);
const RANDOM_IDS = Array.from({ length: 100_000 }, () => randomId(rand, 'anon'));
const SEQUENTIAL_IDS = Array.from({ length: 100_000 }, (_, i) => `visitor-${i}`);

function share(experiment: Experiment, ids: string[], variant: string): number {
  return ids.filter((id) => assignVariant(experiment, id) === variant).length / ids.length;
}

describe('murmur3', () => {
  it('matches published MurmurHash3 x86_32 reference values', () => {
    expect(murmur3('')).toBe(0);
    expect(murmur3('', 1)).toBe(0x514e28b7);
    expect(murmur3('hello')).toBe(0x248bfa47);
    expect(murmur3('The quick brown fox jumps over the lazy dog')).toBe(0x2e4ff723);
  });
});

describe('assignVariant', () => {
  it('gives the same ID the same variant every time', () => {
    const first = RANDOM_IDS.slice(0, 1000).map((id) => assignVariant(EXPERIMENT, id));
    const second = RANDOM_IDS.slice(0, 1000).map((id) => assignVariant(EXPERIMENT, id));
    expect(second).toEqual(first);
  });

  it.each([
    ['random', RANDOM_IDS],
    ['sequential', SEQUENTIAL_IDS],
  ])('keeps a 50/50 split within ±1%% on 100k %s IDs', (_, ids) => {
    expect(Math.abs(share(EXPERIMENT, ids, 'treatment') - 0.5)).toBeLessThan(0.01);
  });

  it('follows weights', () => {
    const weighted = { ...EXPERIMENT, weights: [9, 1] };
    expect(Math.abs(share(weighted, RANDOM_IDS, 'treatment') - 0.1)).toBeLessThan(0.01);
  });

  it('splits independently per experiment key', () => {
    const other = { ...EXPERIMENT, key: 'another-experiment' };
    const ids = RANDOM_IDS.slice(0, 20_000);
    const same = ids.filter((id) => assignVariant(EXPERIMENT, id) === assignVariant(other, id)).length;
    expect(Math.abs(same / ids.length - 0.5)).toBeLessThan(0.02);
  });
});
