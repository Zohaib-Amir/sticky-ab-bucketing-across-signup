import { fireEvent, render, screen } from '@testing-library/react';
import { Component, StrictMode, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Experiment } from '../src/hash';
import { QUESTIONS, SampleQuiz } from '../src/sampleQuiz';
import { ExperimentProvider, useExperiment, type Exposure } from '../src/useExperiment';

const EXPERIMENT: Experiment = { key: 'banner', variants: ['a', 'b'] };

function renderWithProvider(ui: ReactNode) {
  const exposures: Exposure[] = [];
  const result = render(
    <ExperimentProvider anonymousId="anon-1" policy="sticky" onExposure={(e) => exposures.push(e)}>
      {ui}
    </ExperimentProvider>,
  );
  return { exposures, ...result };
}

function Banner() {
  return <p>variant {useExperiment(EXPERIMENT)}</p>;
}

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <p>fallback</p> : this.props.children;
  }
}

afterEach(() => vi.restoreAllMocks());

describe('useExperiment', () => {
  it('logs the exposure after the variant is committed, not during render', () => {
    const loggedDuringRender: number[] = [];
    let exposures: Exposure[] = [];
    function Probe() {
      const variant = useExperiment(EXPERIMENT);
      loggedDuringRender.push(exposures.length);
      return <p>variant {variant}</p>;
    }
    ({ exposures } = renderWithProvider(<Probe />));

    expect(loggedDuringRender).toEqual([0]);
    expect(exposures).toEqual([
      { experiment: 'banner', variant: expect.any(String), bucketingId: 'anon-1', anonymousId: 'anon-1', userId: null },
    ]);
    expect(screen.getByText(`variant ${exposures[0].variant}`)).toBeTruthy();
  });

  it('logs nothing when the render is thrown away before commit', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    function Broken(): ReactNode {
      useExperiment(EXPERIMENT);
      throw new Error('render failed');
    }
    const { exposures } = renderWithProvider(
      <Boundary>
        <Broken />
      </Boundary>,
    );
    expect(screen.getByText('fallback')).toBeTruthy();
    expect(exposures).toEqual([]);
  });

  it('logs once under StrictMode and across re-renders', () => {
    const { exposures, rerender } = renderWithProvider(
      <StrictMode>
        <Banner />
        <Banner />
      </StrictMode>,
    );
    rerender(
      <ExperimentProvider anonymousId="anon-1" policy="sticky" onExposure={(e) => exposures.push(e)}>
        <Banner />
      </ExperimentProvider>,
    );
    expect(exposures).toHaveLength(1);
  });
});

describe('sample quiz', () => {
  it('logs no exposure for a visitor who leaves before the results step', () => {
    const { exposures, unmount } = renderWithProvider(<SampleQuiz createAccount={() => 'user-1'} />);
    fireEvent.click(screen.getByRole('button', { name: QUESTIONS[0].answers[0] }));
    unmount();
    expect(exposures).toEqual([]);
  });

  it('logs one exposure for a visitor who reaches results and signs up', () => {
    const { exposures } = renderWithProvider(<SampleQuiz createAccount={() => 'user-1'} />);
    for (const question of QUESTIONS) fireEvent.click(screen.getByRole('button', { name: question.answers[0] }));
    const before = screen.getByRole('region', { name: 'Results' }).dataset.variant;

    fireEvent.click(screen.getByRole('button', { name: /create an account/i }));

    expect(screen.getByText('Saved to your account.')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Results' }).dataset.variant).toBe(before);
    expect(exposures).toEqual([expect.objectContaining({ variant: before, bucketingId: 'anon-1', userId: null })]);
  });
});
