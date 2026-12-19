import { useState } from 'react';
import type { Experiment } from './hash';
import { useExperiment, useIdentify } from './useExperiment';

// Sample quiz used by the tests and the simulation. Neutral placeholder content;
// the answers do not change the result.

export const RESULTS_LAYOUT: Experiment = {
  key: 'quiz-results-layout',
  variants: ['control', 'single-pick'],
};

export const QUESTIONS: { text: string; answers: string[] }[] = [
  { text: 'How much daylight does the room get?', answers: ['Lots', 'Some', 'Very little'] },
  { text: 'How often do you want to water plants?', answers: ['Weekly', 'Every few weeks'] },
];

export function SampleQuiz({ createAccount }: { createAccount: () => string }) {
  const [step, setStep] = useState(0);
  const identify = useIdentify();
  const next = () => setStep((s) => s + 1);

  if (step < QUESTIONS.length) {
    const question = QUESTIONS[step];
    return (
      <fieldset>
        <legend>{question.text}</legend>
        {question.answers.map((answer) => (
          <button key={answer} onClick={next}>
            {answer}
          </button>
        ))}
      </fieldset>
    );
  }

  const signedUp = step > QUESTIONS.length;
  return (
    <main>
      <Results />
      {signedUp ? (
        <p>Saved to your account.</p>
      ) : (
        <button
          onClick={() => {
            identify(createAccount());
            next();
          }}
        >
          Create an account to save these results
        </button>
      )}
    </main>
  );
}

// The experiment step. It stays mounted across sign-up, so it re-renders with
// whatever bucketing ID the provider uses after identify().
function Results() {
  const layout = useExperiment(RESULTS_LAYOUT);
  return (
    <section aria-label="Results" data-variant={layout}>
      {layout === 'single-pick' ? (
        <p>Your pick: snake plant</p>
      ) : (
        <ul>
          <li>Snake plant</li>
          <li>ZZ plant</li>
          <li>Pothos</li>
        </ul>
      )}
    </section>
  );
}
