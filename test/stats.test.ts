import { describe, expect, it } from 'vitest';
import { assignVariant, type Experiment } from '../src/hash';
import { mulberry32, randomId } from '../src/random';
import { SRM_ALPHA, srmTest } from '../src/stats';

const rand = mulberry32(2);
const IDS = Array.from({ length: 100_000 }, () => randomId(rand, 'anon'));

function counts(experiment: Experiment): [number, number] {
  const treatment = IDS.filter((id) => assignVariant(experiment, id) === 'treatment').length;
  return [IDS.length - treatment, treatment];
}

describe('srmTest', () => {
  it('matches chi-square critical values for one degree of freedom', () => {
    // Counts chosen so chi-square is about 3.84 (p = 0.05) and 10.82 (p = 0.001).
    expect(srmTest([50_310, 49_690]).pValue).toBeCloseTo(0.05, 3);
    expect(srmTest([50_520, 49_480]).pValue).toBeCloseTo(0.001, 4);
  });

  it('does not flag an even split', () => {
    const result = srmTest(counts({ key: 'srm-even', variants: ['control', 'treatment'] }));
    expect(result.pValue).toBeGreaterThan(SRM_ALPHA);
  });

  it('flags a deliberately skewed 52/48 split', () => {
    const skewed = counts({ key: 'srm-skewed', variants: ['control', 'treatment'], weights: [52, 48] });
    expect(srmTest(skewed).pValue).toBeLessThan(SRM_ALPHA);
    // The same counts pass when the plan really was 52/48.
    expect(srmTest(skewed, [52, 48]).pValue).toBeGreaterThan(SRM_ALPHA);
  });
});
