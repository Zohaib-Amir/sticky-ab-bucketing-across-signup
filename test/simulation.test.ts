import { describe, expect, it } from 'vitest';
import { runVisitors, simulate } from '../src/simulation';

describe('simulation', () => {
  it('is reproducible from a seed', () => {
    expect(simulate('sticky', 200, 3)).toEqual(simulate('sticky', 200, 3));
  });

  it('runs the same visitors under both policies up to sign-up', () => {
    const sticky = simulate('sticky', 300, 3);
    const naive = simulate('naive', 300, 3);
    expect(naive.exposed).toBe(sticky.exposed);
    expect(naive.signedUp).toBe(sticky.signedUp);
  });

  it('gives visitors who leave before the results step no exposure', () => {
    const outcomes = runVisitors('sticky', 3, 300);
    const leavers = outcomes.filter((o) => o.exposures.length === 0);
    expect(leavers.length).toBeGreaterThan(0);
    expect(leavers.every((o) => !o.signedUp)).toBe(true);
    expect(outcomes.every((o) => o.exposures.length <= 1)).toBe(true);
  });

  it('moves some visitors to the other variant under the naive policy', () => {
    const naive = simulate('naive', 300, 3);
    expect(naive.flipped).toBeGreaterThan(0);
    expect(naive.maxExposuresPerVisitor).toBe(2);
  });
});
