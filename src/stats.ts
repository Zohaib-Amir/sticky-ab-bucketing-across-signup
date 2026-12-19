/** p-value below which a sample ratio mismatch is reported. */
export const SRM_ALPHA = 0.001;

/**
 * Sample ratio mismatch check for a two-arm experiment: chi-square goodness of fit
 * of the observed arm counts against the planned split (one degree of freedom).
 */
export function srmTest(
  observed: readonly [number, number],
  planned: readonly [number, number] = [1, 1],
): { chiSquare: number; pValue: number } {
  const total = observed[0] + observed[1];
  const plannedTotal = planned[0] + planned[1];
  let chiSquare = 0;
  for (const i of [0, 1]) {
    const expected = (total * planned[i]) / plannedTotal;
    chiSquare += (observed[i] - expected) ** 2 / expected;
  }
  // For one degree of freedom, P(X > x) = erfc(sqrt(x / 2)).
  return { chiSquare, pValue: erfc(Math.sqrt(chiSquare / 2)) };
}

/** Complementary error function, fractional error below 1.2e-7 (Numerical Recipes `erfcc`). */
function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const poly =
    -1.26551223 +
    t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 +
    t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))));
  const r = t * Math.exp(-z * z + poly);
  return x >= 0 ? r : 2 - r;
}
