import {
  describeError,
  type FromWorker,
  type Port,
  PROTOCOL,
  type Question,
  type Results,
  type ToWorker,
  timers,
} from './protocol.js';
import type { Completions, Diagnostic, Hover } from './service.js';

export interface ConnectOptions {
  /**
   * How long to wait for the worker to report ready, the time to download its script and libraries included. A script
   * that fails to load may report nothing. Two minutes unless set.
   */
  readyTimeoutMs?: number;
}

/** The service as the page sees it. An answer is about the source the worker held when it ran the question. */
export interface TypeClient {
  /** Resolves when the worker can answer; rejects if it cannot start. */
  ready: Promise<void>;
  update(source: string): void;
  diagnostics(): Promise<Diagnostic[]>;
  completions(position: number): Promise<Completions>;
  hover(position: number): Promise<Hover | null>;
  /** Rejects what is pending and asks the worker to release the service. Ending the worker is the caller's. */
  dispose(): void;
}

interface Pending {
  resolve(result: unknown): void;
  reject(error: Error): void;
}

interface Request extends Pending {
  question: Question;
  position: number;
}

/** What a question amounts to when the document changed before the worker reached it. */
const nothing = ({ question, position }: Request) => {
  if (question === 'completions') return { from: position, to: position, items: [] };
  return question === 'hover' ? null : [];
};

// The document a client speaks of until a worker can hold more than one for it.
const DOC = 0;

export function connect(port: Port, options: ConnectOptions = {}): TypeClient {
  const { readyTimeoutMs = 120_000 } = options;
  const pending = new Map<number, Request>();
  let nextId = 0;
  let failure: Error | undefined;
  let isReady = false;
  let disposed = false;
  let settle: Pending;

  const ready = new Promise<void>((resolve, reject) => {
    settle = { resolve: () => resolve(), reject };
  });
  // Callers that never wait for `ready` still learn of a failure from their requests.
  ready.catch(() => {});

  const post = (message: ToWorker) => port.postMessage(message);

  const fail = (reason: string) => {
    if (failure) return;
    failure = new Error(reason);
    timers.clearTimeout(timer);
    settle.reject(failure);
    for (const request of pending.values()) request.reject(failure);
    pending.clear();
  };

  const timer = timers.setTimeout(
    () => fail(`the TypeScript worker was not ready within ${readyTimeoutMs} ms`),
    readyTimeoutMs,
  );

  port.onmessage = ({ data }: { data: FromWorker }) => {
    // Other code may post to the same port.
    if (typeof data !== 'object' || data === null) return;
    if (data.type === 'ready') {
      if (data.protocol !== PROTOCOL) {
        // A worker from before the number was sent speaks the first protocol.
        return fail(`the TypeScript worker speaks protocol ${data.protocol ?? 1}, not ${PROTOCOL}; reload the page`);
      }
      isReady = true;
      timers.clearTimeout(timer);
      settle.resolve(undefined);
      return;
    }
    if (data.type === 'failed') {
      if (data.doc === undefined || data.doc === DOC) fail(`the TypeScript worker failed: ${data.error}`);
      return;
    }
    if (data.type === 'opened') return;
    const request = pending.get(data.id);
    if (!request) return;
    pending.delete(data.id);
    if (data.type === 'error') request.reject(new Error(data.error));
    else request.resolve('superseded' in data ? nothing(request) : data.result);
  };
  if ('onerror' in port) {
    // Before ready this is how a script that cannot load shows. Afterwards the worker is still running and its
    // service still answers, and a request that failed gets its own reply.
    port.onerror = (event: { message?: string }) => {
      if (!isReady) fail(`the TypeScript worker failed: ${event.message ?? 'unknown error'}`);
    };
  }

  const ask = <Q extends Question>(question: Q, position = 0): Promise<Results[Q]> => {
    if (failure) return Promise.reject(failure);
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      pending.set(id, { question, position, resolve: resolve as (result: unknown) => void, reject });
      try {
        post({ type: 'ask', doc: DOC, id, question, position });
      } catch (error) {
        pending.delete(id);
        reject(new Error(describeError(error)));
      }
    });
  };

  return {
    ready,
    update(source) {
      if (!failure) post({ type: 'update', doc: DOC, source });
    },
    diagnostics: () => ask('diagnostics'),
    completions: (position) => ask('completions', position),
    hover: (position) => ask('hover', position),
    dispose() {
      if (disposed) return;
      disposed = true;
      // Sent after a failure too: a worker that started too late still holds a service.
      try {
        post({ type: 'dispose' });
      } catch {
        // The port is already closed, so there is nothing to release.
      }
      fail('the TypeScript client was disposed');
      port.onmessage = null;
    },
  };
}
