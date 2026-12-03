import type {
  CompletionName,
  Completions,
  Definition,
  Details,
  Diagnostic,
  Hover,
  Query,
  SignatureHelp,
} from './service.js';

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
  queries: Query[];
  details: Details | null;
  signatureHelp: SignatureHelp | null;
  definition: Definition[];
  addFile: null;
  imports: string[];
}

export type Question = keyof Results;

/** Raised with every change to the messages: a page can meet a worker script cached from another version. */
export const PROTOCOL = 9;

/** `doc` says which document is meant. Document 0 is there from the start. */
export type ToWorker =
  /** Documents opened into the same group are files of one project, by their names. */
  | { type: 'open'; doc: number; group?: { group: string; name: string } }
  | { type: 'close'; doc: number }
  | { type: 'update'; doc: number; source: string }
  /**
   * `entry` names the completion a `details` question is about; `autoImport` goes with `completions`, and `file` with
   * `addFile`.
   */
  | {
      type: 'ask';
      doc: number;
      id: number;
      question: Question;
      position: number;
      entry?: CompletionName;
      autoImport?: boolean;
      file?: { path: string; text: string };
    }
  | { type: 'dispose' };

export type FromWorker =
  | { type: 'ready'; protocol: number }
  | { type: 'opened'; doc: number }
  /** Something the document may import changed, came or went, so what was said about it may not hold. */
  | { type: 'stale'; doc: number }
  /** Without `doc`, nothing in the worker can be used. */
  | { type: 'failed'; doc?: number; error: string }
  | { type: 'answer'; id: number; result: Results[Question] }
  /** The document changed before the question was reached, so its position no longer means anything. */
  | { type: 'answer'; id: number; superseded: true }
  | { type: 'error'; id: number; error: string };

export const describeError = (error: unknown) => (error instanceof Error ? error.message : String(error));

// Declared here because the package assumes neither the DOM's types nor Node's.
export const timers = globalThis as unknown as {
  setTimeout(run: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
};
