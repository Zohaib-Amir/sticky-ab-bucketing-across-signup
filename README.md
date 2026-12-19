# sticky-ab-bucketing-across-signup

A React + TypeScript experiment hook that keeps a visitor's A/B variant when they sign up partway through a quiz funnel.

If bucketing switches from the anonymous ID to the user ID at sign-up, about half the visitors who sign up move to the other variant and their conversion is credited there. Here `identify()` keeps the anonymous ID as the bucketing ID, and `useExperiment` logs one exposure per visitor in an effect, after React commits the variant.

## Run it

Node 22.12+. No keys, no network after install.

```sh
npm install && npm test   # all tests pass
POLICY=naive npm test     # stickiness test fails, prints flipped visitors
npm run simulate          # both policies, 10,000 simulated visitors
```

PowerShell: `$env:POLICY='naive'; npm test`

## Simulated output (seed 42)

```
policy  flipped at sign-up  max exposures     measured lift (95% CI)  built-in lift  SRM p-value
naive         1154 (11.5%)              2   +10.1% (+3.0% to +17.6%)         +20.0%   0.0002 SRM
sticky            0 (0.0%)              1  +24.7% (+16.6% to +33.3%)         +20.0%       0.2666
```

Same visitors and choices in both rows. Naive credits flipped sign-ups to a random arm, so the lift is diluted and arm sizes fail the SRM check. Sticky's interval contains the built-in lift. Inputs are made up (`src/simulation.tsx`).

## Where to look

`src/useExperiment.ts`: provider, hook, `identify()`, exposure after commit. `src/sampleQuiz.tsx`: neutral sample quiz.

## Rough edges

- The anonymous ID is passed in; a real app must create it before the first experiment and share it across site and app (e.g. a first-party cookie).
- A returning user on a new device gets a new anonymous ID unless the anonymous-to-user link is stored server-side.
- SRM check: two arms only.
- Next step with real data: count visitors whose exposures appear under two IDs.
