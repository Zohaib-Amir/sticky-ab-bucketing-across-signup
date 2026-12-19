import './setup';
import { SIMULATION, simulate, type PolicyResult } from '../src/simulation';
import { SRM_ALPHA } from '../src/stats';

const SEED = 42;
const VISITORS = 10_000;

const pct = (x: number) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)}%`;
const share = (x: number) => `${(x * 100).toFixed(1)}%`;

const columns: [string, (r: PolicyResult) => string][] = [
  ['policy', (r) => r.policy],
  ['flipped at sign-up', (r) => `${r.flipped} (${share(r.flipped / r.visitors)})`],
  ['max exposures', (r) => String(r.maxExposuresPerVisitor)],
  ['measured lift (95% CI)', (r) => `${pct(r.measuredLift)} (${pct(r.liftInterval[0])} to ${pct(r.liftInterval[1])})`],
  ['built-in lift', () => pct(SIMULATION.builtInLift)],
  ['SRM p-value', (r) => `${r.srmPValue.toFixed(4)}${r.srmPValue < SRM_ALPHA ? ' SRM' : ''}`],
];

const results = (['naive', 'sticky'] as const).map((policy) => simulate(policy, VISITORS, SEED));
const [{ exposed, signedUp }] = results;

console.log(`SIMULATED DATA: ${VISITORS} simulated visitors per policy, seed ${SEED}. Not real traffic.`);
console.log(
  `Inputs: ${share(SIMULATION.dropOffBeforeResults)} leave before the results step, ` +
    `${share(SIMULATION.signUpRate)} of control visitors sign up, treatment lift ${pct(SIMULATION.builtInLift)}.`,
);
console.log(`Same visitors and choices under both policies: ${exposed} reached results, ${signedUp} signed up.\n`);

const cells = [columns.map(([title]) => title), ...results.map((r) => columns.map(([, cell]) => cell(r)))];
const widths = columns.map((_, c) => Math.max(...cells.map((row) => row[c].length)));
for (const row of cells) console.log(row.map((cell, c) => (c === 0 ? cell.padEnd(widths[c]) : cell.padStart(widths[c]))).join('  '));

console.log(
  `\nflipped: simulated visitors whose results layout changed at sign-up (share of all visitors).` +
    `\nmeasured lift: sign-up rate ratio, each visitor credited to the variant of their last exposure.` +
    `\nSRM p-value: chi-square of those per-variant visitor counts against 50/50; "SRM" below ${SRM_ALPHA}.`,
);
