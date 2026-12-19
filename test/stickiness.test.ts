import { describe, expect, it } from 'vitest';
import { simulate } from '../src/simulation';
import type { Policy } from '../src/useExperiment';

// `POLICY=naive npm test` runs this test against the naive policy to show what it catches.
const POLICY = (process.env.POLICY ?? 'sticky') as Policy;
if (POLICY !== 'sticky' && POLICY !== 'naive') throw new Error(`POLICY must be sticky or naive, got ${POLICY}`);

describe(`stickiness across sign-up (POLICY=${POLICY})`, () => {
  it('keeps every simulated visitor in the same variant after identify()', () => {
    const result = simulate(POLICY, 1_000, 7);
    expect(result.signedUp).toBeGreaterThan(0);
    expect(
      result.flipped,
      `${result.flipped} of ${result.signedUp} simulated visitors who signed up changed variant at sign-up`,
    ).toBe(0);
    expect(result.maxExposuresPerVisitor, 'exposures per visitor').toBe(1);
  });
});
