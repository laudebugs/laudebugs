import type { Completions, Diagnostic, Hover } from './service.js';

/**
 * The part of a Worker, a MessagePort or a worker's own global scope that the two sides use. `onmessage` takes any
 * event so that each of those, whose event types differ, can be passed as it is.
 */
export interface Port {
  postMessage(message: unknown): void;
  // biome-ignore lint/suspicious/noExplicitAny: see above
  onmessage: ((event: any) => void) | null;
  // biome-ignore lint/suspicious/noExplicitAny: a Worker reports a script that failed to load here
  onerror?: ((event: any) => void) | null;
}

/** What each question returns. */
export interface Results {
  diagnostics: Diagnostic[];
  completions: Completions;
  hover: Hover | null;
}

export type Question = keyof Results;

export type ToWorker =
  | { type: 'update'; source: string }
  | { type: 'ask'; id: number; question: Question; position: number }
  | { type: 'dispose' };

export type FromWorker =
  | { type: 'ready' }
  | { type: 'failed'; error: string }
  | { type: 'answer'; id: number; result: Results[Question] }
  | { type: 'error'; id: number; error: string };

export const describeError = (error: unknown) => (error instanceof Error ? error.message : String(error));

// Declared here because the package assumes neither the DOM's types nor Node's.
export const timers = globalThis as unknown as {
  setTimeout(run: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
};
