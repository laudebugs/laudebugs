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
import type {
  CompletionName,
  CompletionOptions,
  Completions,
  Definition,
  Details,
  Diagnostic,
  Hover,
  Query,
  SignatureHelp,
} from './service.js';

export interface ConnectOptions {
  /**
   * How long to wait for the worker to report ready, the time to download its script and libraries included. A script
   * that fails to load may report nothing. Two minutes unless set.
   */
  readyTimeoutMs?: number;
}

/** One document of the service, as the page sees it. An answer is about the source the worker held when it ran. */
export interface TypeClient {
  /** Resolves when the document can be asked about; rejects if it cannot be. */
  ready: Promise<void>;
  update(source: string): void;
  diagnostics(): Promise<Diagnostic[]>;
  completions(position: number, options?: CompletionOptions): Promise<Completions>;
  hover(position: number): Promise<Hover | null>;
  /** Answers every `// ^?` comment. Optional, for a client of your own. */
  queries?(): Promise<Query[]>;
  /** More about one of the completions at a position. Optional, for a client of your own. */
  details?(position: number, entry: CompletionName): Promise<Details | null>;
  /** The call around a position. Optional, for a client of your own. */
  signatureHelp?(position: number): Promise<SignatureHelp | null>;
  /** Where the name at a position is defined. Optional, for a client of your own. */
  definition?(position: number): Promise<Definition[]>;
  /**
   * Adds a file the source may import; see `TypeService.addFile`. Rejects a path the service refuses, such as one that is not relative. In a group,
   * every document sees it. Optional, for a client of your own.
   */
  addFile?(path: string, text: string): Promise<void>;
  /** The packages the source imports. Optional, for a client of your own. */
  imports?(): Promise<string[]>;
  /**
   * Calls `listener` when something this document may import changes, comes or goes, so that errors are worth asking
   * for again: a file added with `addFile`, or another document of its group. Returns how to stop. Optional, for a
   * client of your own.
   */
  onStale?(listener: () => void): () => void;
  /**
   * Rejects what is pending and releases the document. The client that `connect` returned releases the whole worker's
   * services and ends every client opened from it. Ending the worker is the caller's.
   */
  dispose(): void;
}

/** A client that can open others on its worker: what `connect` returns. */
export interface WorkerClient extends TypeClient {
  queries(): Promise<Query[]>;
  details(position: number, entry: CompletionName): Promise<Details | null>;
  signatureHelp(position: number): Promise<SignatureHelp | null>;
  definition(position: number): Promise<Definition[]>;
  addFile(path: string, text: string): Promise<void>;
  imports(): Promise<string[]>;
  onStale(listener: () => void): () => void;
  /**
   * A client for another document on the same worker, with its own source. Dispose of it when its editor goes. Where
   * the document cannot be had, as after dispose, the new client's `ready` and every request reject.
   *
   * Documents opened into the same `group` can import one another by `name`, such as `./other` for `other.ts`. The
   * worker's `serve` must be given `createProject`. The client `connect` returned is in no group.
   */
  open(into?: { group: string; name: string }): WorkerClient;
}

interface Pending {
  resolve(result: unknown): void;
  reject(error: Error): void;
}

interface Request extends Pending {
  doc: number;
  question: Question;
  position: number;
}

interface Document {
  readonly id: number;
  readonly ready: Promise<void>;
  failure?: Error;
  disposed: boolean;
  readonly listeners: Set<() => void>;
  becomeReady(): void;
  fail(reason: string): void;
}

/** What a question amounts to when the document changed before the worker reached it. */
const nothing = ({ question, position }: Request) => {
  if (question === 'completions') return { from: position, to: position, items: [] };
  return ['diagnostics', 'queries', 'definition'].includes(question) ? [] : null;
};

// The document the worker holds from the start.
const FIRST = 0;

export function connect(port: Port, options: ConnectOptions = {}): WorkerClient {
  const { readyTimeoutMs = 120_000 } = options;
  const pending = new Map<number, Request>();
  const documents = new Map<number, Document>();
  let nextId = 0;
  let nextDoc = FIRST;
  /** Why nothing in the worker can be used any more. */
  let broken: string | undefined;
  let isReady = false;

  const post = (message: ToWorker) => port.postMessage(message);

  /** A client for a document that cannot be had; nothing is kept for it. */
  const refusedClient = (reason: string): WorkerClient => {
    const error = new Error(reason);
    const refuse = () => Promise.reject(error);
    const ready = refuse();
    ready.catch(() => {});
    return {
      ready,
      update() {},
      diagnostics: refuse,
      completions: refuse,
      hover: refuse,
      queries: refuse,
      details: refuse,
      signatureHelp: refuse,
      definition: refuse,
      addFile: refuse,
      imports: refuse,
      onStale: () => () => {},
      open: () => refusedClient(reason),
      dispose() {},
    };
  };

  const makeDocument = (id: number): Document => {
    let settle!: Pending;
    const ready = new Promise<void>((resolve, reject) => {
      settle = { resolve: () => resolve(), reject };
    });
    // Callers that never wait for `ready` still learn of a failure from their requests.
    ready.catch(() => {});
    const document: Document = {
      id,
      ready,
      disposed: false,
      listeners: new Set(),
      becomeReady() {
        timers.clearTimeout(timer);
        settle.resolve(undefined);
      },
      fail(reason) {
        if (document.failure) return;
        document.failure = new Error(reason);
        timers.clearTimeout(timer);
        settle.reject(document.failure);
        for (const [request, waiting] of pending) {
          if (waiting.doc !== id) continue;
          pending.delete(request);
          waiting.reject(document.failure);
        }
      },
    };
    const timer = timers.setTimeout(() => {
      const reason = `the TypeScript worker was not ready within ${readyTimeoutMs} ms`;
      if (id === FIRST) failAll(reason);
      else document.fail(reason);
    }, readyTimeoutMs);
    documents.set(id, document);
    return document;
  };

  const failAll = (reason: string) => {
    broken ??= reason;
    for (const document of documents.values()) document.fail(reason);
  };

  const first = makeDocument(FIRST);

  port.onmessage = ({ data }: { data: FromWorker }) => {
    // Other code may post to the same port.
    if (typeof data !== 'object' || data === null) return;
    if (data.type === 'ready') {
      if (data.protocol !== PROTOCOL) {
        // A worker from before the number was sent speaks the first protocol.
        return failAll(`the TypeScript worker speaks protocol ${data.protocol ?? 1}, not ${PROTOCOL}; reload the page`);
      }
      isReady = true;
      first.becomeReady();
    } else if (data.type === 'opened') documents.get(data.doc)?.becomeReady();
    else if (data.type === 'stale') {
      for (const listener of documents.get(data.doc)?.listeners ?? []) listener();
    } else if (data.type === 'failed') {
      const reason = `the TypeScript worker failed: ${data.error}`;
      if (data.doc === undefined) failAll(reason);
      else documents.get(data.doc)?.fail(reason);
    } else if (data.type === 'answer' || data.type === 'error') {
      const request = pending.get(data.id);
      if (!request) return;
      pending.delete(data.id);
      if (data.type === 'error') request.reject(new Error(data.error));
      else request.resolve('superseded' in data ? nothing(request) : data.result);
    }
  };
  if ('onerror' in port) {
    // Before ready this is how a script that cannot load shows. Afterwards the worker is still running and its
    // services still answer, and a request that failed gets its own reply.
    port.onerror = (event: { message?: string }) => {
      if (!isReady) failAll(`the TypeScript worker failed: ${event.message ?? 'unknown error'}`);
    };
  }

  const ask = <Q extends Question>(
    document: Document,
    question: Q,
    position = 0,
    about: Pick<Extract<ToWorker, { type: 'ask' }>, 'entry' | 'autoImport' | 'file'> = {},
  ): Promise<Results[Q]> => {
    if (document.failure) return Promise.reject(document.failure);
    const id = ++nextId;
    const doc = document.id;
    return new Promise((resolve, reject) => {
      pending.set(id, { doc, question, position, resolve: resolve as (result: unknown) => void, reject });
      try {
        post({ type: 'ask', doc, id, question, position, ...about });
      } catch (error) {
        pending.delete(id);
        reject(new Error(describeError(error)));
      }
    });
  };

  const release = (message: ToWorker) => {
    // Sent after a failure too: a worker that started too late still holds a service.
    try {
      post(message);
    } catch {
      // The port is already closed, so there is nothing to release.
    }
  };

  const open = (from: Document, into?: { group: string; name: string }): WorkerClient => {
    if (from.disposed || first.disposed) return refusedClient('the TypeScript client was disposed');
    if (broken !== undefined) return refusedClient(broken);
    const document = makeDocument(++nextDoc);
    try {
      post({ type: 'open', doc: document.id, group: into });
    } catch (error) {
      document.fail(describeError(error));
    }
    return clientFor(document);
  };

  const dispose = (document: Document) => {
    if (document.disposed) return;
    document.disposed = true;
    if (document !== first) {
      // After the first client went there is nothing left to close.
      if (!first.disposed) release({ type: 'close', doc: document.id });
      document.fail('the TypeScript client was disposed');
      documents.delete(document.id);
      return;
    }
    release({ type: 'dispose' });
    failAll('the TypeScript client was disposed');
    documents.clear();
    port.onmessage = null;
  };

  const clientFor = (document: Document): WorkerClient => ({
    ready: document.ready,
    update(source) {
      if (!document.failure) post({ type: 'update', doc: document.id, source });
    },
    diagnostics: () => ask(document, 'diagnostics'),
    completions: (position, options) => ask(document, 'completions', position, { autoImport: options?.autoImport }),
    hover: (position) => ask(document, 'hover', position),
    queries: () => ask(document, 'queries'),
    details: (position, entry) => ask(document, 'details', position, { entry }),
    signatureHelp: (position) => ask(document, 'signatureHelp', position),
    definition: (position) => ask(document, 'definition', position),
    addFile: (path, text) => ask(document, 'addFile', 0, { file: { path, text } }).then(() => {}),
    imports: () => ask(document, 'imports'),
    onStale(listener) {
      document.listeners.add(listener);
      return () => void document.listeners.delete(listener);
    },
    open: (into) => open(document, into),
    dispose: () => dispose(document),
  });

  return clientFor(first);
}
