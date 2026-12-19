import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { assignVariant, type Experiment } from './hash';

/**
 * Which ID is hashed once the visitor has signed up.
 * - `sticky`: the anonymous ID keeps bucketing the visitor after identify().
 * - `naive`: once a user ID is known, bucket by the user ID.
 */
export type Policy = 'sticky' | 'naive';

export interface Exposure {
  experiment: string;
  variant: string;
  /** The ID that was hashed to pick `variant`. */
  bucketingId: string;
  anonymousId: string;
  userId: string | null;
}

export function bucketingIdFor(policy: Policy, anonymousId: string, userId: string | null): string {
  if (policy === 'naive' && userId !== null) return userId;
  // Signing up halfway through a funnel does not make the visitor a new subject of an
  // experiment they are already in, so keep hashing the anonymous ID. Joining later
  // events back to the exposure then needs the anonymous ID or a stored link to it.
  return anonymousId;
}

interface ExperimentContextValue {
  bucketingId: string;
  identify: (userId: string) => void;
  logExposure: (experiment: string, variant: string) => void;
}

const ExperimentContext = createContext<ExperimentContextValue | null>(null);

export interface ExperimentProviderProps {
  /** Created before the first experiment renders and kept for the whole visit, e.g. in a first-party cookie. */
  anonymousId: string;
  policy?: Policy;
  /** Called once per experiment and bucketing ID, after the variant has been committed to the DOM. */
  onExposure: (exposure: Exposure) => void;
  children?: ReactNode;
}

export function ExperimentProvider({ anonymousId, policy = 'sticky', onExposure, children }: ExperimentProviderProps) {
  const [userId, setUserId] = useState<string | null>(null);
  const bucketingId = bucketingIdFor(policy, anonymousId, userId);

  // Outlives re-renders and StrictMode's second effect run, so each exposure is sent once.
  // Under the naive policy the bucketing ID changes at sign-up, so a second exposure is
  // sent for the new ID: that is the behaviour being compared, not a bug in the dedupe.
  const sent = useRef(new Set<string>());

  const identify = useCallback((id: string) => setUserId(id), []);

  const logExposure = useCallback(
    (experiment: string, variant: string) => {
      const key = `${experiment}\u0000${bucketingId}`;
      if (sent.current.has(key)) return;
      sent.current.add(key);
      onExposure({ experiment, variant, bucketingId, anonymousId, userId });
    },
    [anonymousId, bucketingId, userId, onExposure],
  );

  const value = useMemo(
    () => ({ bucketingId, identify, logExposure }),
    [bucketingId, identify, logExposure],
  );
  return createElement(ExperimentContext.Provider, { value }, children);
}

function useExperimentContext(): ExperimentContextValue {
  const context = useContext(ExperimentContext);
  if (context === null) throw new Error('useExperiment and useIdentify must be called inside <ExperimentProvider>.');
  return context;
}

/** Returns the visitor's variant and logs one exposure after React has committed it. */
export function useExperiment(experiment: Experiment): string {
  const { bucketingId, logExposure } = useExperimentContext();
  const variant = assignVariant(experiment, bucketingId);

  // Render can run twice or be thrown away (StrictMode, Suspense, an error boundary).
  // Effects only run for output React committed, so an exposure means the variant was
  // on the page. A step the visitor never reaches never renders, so it logs nothing.
  useEffect(() => {
    logExposure(experiment.key, variant);
  }, [logExposure, experiment.key, variant]);

  return variant;
}

/** Call with the new user ID at sign-up. Whether bucketing changes depends on the provider's policy. */
export function useIdentify(): (userId: string) => void {
  return useExperimentContext().identify;
}
