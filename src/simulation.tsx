import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { murmur3 } from './hash';
import { mulberry32, randomId } from './random';
import { QUESTIONS, RESULTS_LAYOUT, SampleQuiz } from './sampleQuiz';
import { srmTest } from './stats';
import { ExperimentProvider, type Exposure, type Policy } from './useExperiment';

// Inputs to the simulation. They are made up to show the mechanism and are not
// measurements of any real funnel.
export const SIMULATION = {
  /** Share of visitors who leave on a quiz question, before the results step. */
  dropOffBeforeResults: 0.3,
  /** Sign-up rate for visitors shown the control results layout. */
  signUpRate: 0.3,
  /** Relative lift in sign-up rate built into the treatment layout. */
  builtInLift: 0.2,
};

const [CONTROL, TREATMENT] = RESULTS_LAYOUT.variants;

export interface VisitorOutcome {
  exposures: Exposure[];
  signedUp: boolean;
  /** The results layout changed when the visitor signed up. */
  flipped: boolean;
}

/**
 * Simulated visits: the provider, hook and quiz the tests use, rendered into a DOM and
 * clicked through. flushSync renders each step synchronously, and React runs the
 * effects of a synchronous render before returning, so exposures are logged before the
 * next line. Each visitor has its own random stream, so a visitor makes the same
 * choices under both policies until the policies differ.
 */
export function runVisitors(policy: Policy, seed: number, count: number): VisitorOutcome[] {
  const container = document.createElement('div');
  const root = createRoot(container);
  try {
    return Array.from({ length: count }, (_, index) => runVisitor(root, container, policy, seed, index));
  } finally {
    root.unmount();
  }
}

function runVisitor(root: Root, container: HTMLElement, policy: Policy, seed: number, index: number): VisitorOutcome {
  const rand = mulberry32(murmur3(`${seed}:${index}`));
  const anonymousId = randomId(rand, 'anon');
  const userId = randomId(rand, 'user');
  const exposures: Exposure[] = [];
  // A new key mounts a fresh provider, so nothing carries over from the previous visitor.
  flushSync(() =>
    root.render(
      <ExperimentProvider key={index} anonymousId={anonymousId} policy={policy} onExposure={(e) => exposures.push(e)}>
        <SampleQuiz createAccount={() => userId} />
      </ExperimentProvider>,
    ),
  );
  const shownLayout = () => container.querySelector('[data-variant]')?.getAttribute('data-variant');
  const click = (selector: string) => flushSync(() => container.querySelector<HTMLElement>(selector)!.click());

  const leaves = rand() < SIMULATION.dropOffBeforeResults;
  const questionsAnswered = leaves ? Math.floor(rand() * QUESTIONS.length) : QUESTIONS.length;
  for (let q = 0; q < questionsAnswered; q++) click('fieldset button');
  if (leaves) return { exposures, signedUp: false, flipped: false };

  const before = shownLayout();
  const lift = before === TREATMENT ? 1 + SIMULATION.builtInLift : 1;
  if (rand() >= SIMULATION.signUpRate * lift) return { exposures, signedUp: false, flipped: false };

  click('main > button');
  return { exposures, signedUp: true, flipped: shownLayout() !== before };
}

export interface PolicyResult {
  policy: Policy;
  visitors: number;
  /** Visitors with at least one exposure. */
  exposed: number;
  signedUp: number;
  flipped: number;
  maxExposuresPerVisitor: number;
  /** Visitors and sign-ups per variant, crediting each visitor to their last exposure. */
  arms: Record<string, { visitors: number; signedUp: number }>;
  measuredLift: number;
  /** 95% interval for the measured lift. */
  liftInterval: [number, number];
  srmPValue: number;
}

export function simulate(policy: Policy, visitors: number, seed: number): PolicyResult {
  const arms = Object.fromEntries(RESULTS_LAYOUT.variants.map((v) => [v, { visitors: 0, signedUp: 0 }]));
  let exposed = 0;
  let signedUp = 0;
  let flipped = 0;
  let maxExposuresPerVisitor = 0;

  for (const visitor of runVisitors(policy, seed, visitors)) {
    maxExposuresPerVisitor = Math.max(maxExposuresPerVisitor, visitor.exposures.length);
    const last = visitor.exposures.at(-1);
    if (!last) continue;
    exposed++;
    if (visitor.signedUp) signedUp++;
    if (visitor.flipped) flipped++;
    // After sign-up, conversion events carry the user ID, so an analysis that joins on
    // the logged-in ID credits the visitor to the variant of their latest exposure.
    arms[last.variant].visitors++;
    if (visitor.signedUp) arms[last.variant].signedUp++;
  }

  const [c, t] = [arms[CONTROL], arms[TREATMENT]];
  const ratio = t.signedUp / t.visitors / (c.signedUp / c.visitors);
  // Normal approximation on the log of the rate ratio.
  const se = Math.sqrt(1 / t.signedUp - 1 / t.visitors + 1 / c.signedUp - 1 / c.visitors);
  return {
    policy,
    visitors,
    exposed,
    signedUp,
    flipped,
    maxExposuresPerVisitor,
    arms,
    measuredLift: ratio - 1,
    liftInterval: [ratio * Math.exp(-1.96 * se) - 1, ratio * Math.exp(1.96 * se) - 1],
    srmPValue: srmTest([c.visitors, t.visitors]).pValue,
  };
}
