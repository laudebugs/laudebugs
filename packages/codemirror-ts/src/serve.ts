import {
  describeError,
  type FromWorker,
  type Port,
  PROTOCOL,
  type Results,
  type ToWorker,
  timers,
} from './protocol.js';
import type { TypeProject, TypeService } from './service.js';

export interface ServeOptions {
  /**
   * Makes the project of a group of documents, which import one another; called when a group's first document opens.
   * Without it, documents cannot be grouped.
   */
  createProject?: (group: string) => TypeProject | Promise<TypeProject>;
  /** Runs the next waiting job after messages that have already arrived. For tests. */
  defer?: (run: () => void) => void;
}

type Ask = Extract<ToWorker, { type: 'ask' }>;

/** The documents opened into one group, and the project they are files of. */
interface Group {
  readonly name: string;
  members: number;
  project?: Promise<TypeProject>;
}

interface Document {
  readonly id: number;
  /** Absent in a document of its own. */
  readonly grouped?: { group: Group; file: string };
  service?: TypeService;
  /** Absent until one arrives: till then the service's file keeps what it started with. */
  source?: string;
  failure?: string;
  /** Files to add and imports to list, in the order asked: cheap, and the text's changing does not cancel them. */
  chores: Ask[];
  /** Questions about a position waiting to be answered. */
  questions: Ask[];
  /** Requests for an error check; they all receive the answer of one. */
  checks: number[];
  /** Requests for the answers to the `// ^?` comments, likewise. */
  queries: number[];
}

// A first completion and error check cost far more than later ones, so they are paid before anyone asks.
const WARM_UP = 'const warmUp = 1;\nwarmUp.';
// The questions answered one by one, before work on the whole source.
const ABOUT_A_POSITION: readonly string[] = ['completions', 'hover', 'details', 'signatureHelp', 'definition'];
// With an error check or queries waiting, this many questions are answered at most before it gets its turn.
const QUESTIONS_BEFORE_A_CHECK = 4;

const warm = (service: TypeService, source: string | undefined) => {
  if (source === undefined) {
    // Nothing is written to a service that has no source: its file may start with text that could not be put back.
    // So a failure here is left for the first question to report; a service of the application's own may only be
    // unable to answer before its first update.
    try {
      service.completions(0);
      service.diagnostics();
    } catch {}
    return;
  }
  service.update(WARM_UP);
  service.completions(WARM_UP.length);
  service.diagnostics();
};

/**
 * The worker side. `create` is the application's, so it chooses TypeScript and the libraries; it is called once for
 * each document outside a group. Give the services it makes one `registry` and they share the parsed libraries. Call this while the
 * worker script first runs: messages that arrive before a listener is set are lost.
 *
 * Files to add and imports to list come before all else, and a change to the text does not cancel them.
 *
 * Questions are answered one at a time, those about a position (completions, hovers, details, signature help and definitions) first,
 * though at most four of them while an error check or a queries request waits, and documents take turns. Only one error
 * check and one queries request per document ever wait: further requests join them and receive the same answer, about
 * the newest source. Queries go before a waiting check. A question about a position still waiting when its document
 * changes is answered as superseded.
 */
export function serve(port: Port, create: () => TypeService | Promise<TypeService>, options: ServeOptions = {}) {
  const defer = options.defer ?? ((run: () => void) => void timers.setTimeout(run, 0));
  const send = (message: FromWorker) => port.postMessage(message);
  const blank = (id: number, grouped?: Document['grouped']): Document => ({
    id,
    grouped,
    chores: [],
    questions: [],
    checks: [],
    queries: [],
  });
  const groups = new Map<string, Group>();

  const join = (name: string) => {
    const group = groups.get(name) ?? { name, members: 0 };
    groups.set(name, group);
    group.members++;
    return group;
  };

  /** The last document to leave takes the project with it, made or still being made. */
  const leave = (group: Group) => {
    if (--group.members > 0) return;
    groups.delete(group.name);
    group.project?.then(
      (project) => project.dispose(),
      () => {},
    );
  };

  const projectOf = (group: Group) => {
    const { createProject } = options;
    if (!createProject) throw new Error('serve was given no createProject, so documents cannot be grouped');
    if (!group.project) {
      group.project = Promise.resolve(group.name).then(createProject);
      // A project that could not be made is tried again for the next document.
      group.project.catch(() => {
        group.project = undefined;
      });
    }
    return group.project;
  };
  /** Work about the whole source: it waits for the questions about a position. */
  const background = (document: Document) => document.checks.length > 0 || document.queries.length > 0;

  // In the order they will next be served.
  const documents = new Map<number, Document>([[0, blank(0)]]);
  let failure: string | undefined;
  let disposed = false;
  let scheduled = false;
  let questionsInARow = 0;
  let started: Promise<void>;

  const waiting = () => [...documents.values()].filter((document) => document.service && !document.failure);

  const schedule = () => {
    if (scheduled || disposed || failure !== undefined) return;
    if (!waiting().some((document) => document.chores.length + document.questions.length > 0 || background(document)))
      return;
    scheduled = true;
    defer(work);
  };

  const refuse = (document: Document, reason: string) => {
    const asked = [...document.chores, ...document.questions].map((question) => question.id);
    for (const id of [...asked, ...document.checks, ...document.queries]) {
      send({ type: 'error', id, error: reason });
    }
    document.chores = [];
    document.questions = [];
    document.checks = [];
    document.queries = [];
  };

  const breakDown = (document: Document, reason: string) => {
    document.failure = reason;
    send({ type: 'failed', doc: document.id, error: reason });
    refuse(document, reason);
  };

  const about = (service: TypeService, { question, position, entry, autoImport }: Ask) => {
    if (question === 'hover') return service.hover(position);
    if (question === 'completions') return service.completions(position, { autoImport });
    if (question === 'definition') {
      if (!service.definition) throw new Error('this service does not find definitions');
      return service.definition(position);
    }
    if (question === 'signatureHelp') {
      if (!service.signatureHelp) throw new Error('this service does not give signature help');
      return service.signatureHelp(position);
    }
    if (!service.details) throw new Error('this service does not give details');
    return entry ? service.details(position, entry) : null;
  };

  const answer = (ids: number[], run: () => Results[keyof Results]) => {
    try {
      const result = run();
      for (const id of ids) send({ type: 'answer', id, result });
    } catch (error) {
      for (const id of ids) send({ type: 'error', id, error: describeError(error) });
    }
  };

  const chore = (document: Document, { id, question, file }: Ask) => {
    const service = document.service as TypeService;
    answer([id], () => {
      if (question === 'imports') {
        if (!service.imports) throw new Error('this service does not list imports');
        return service.imports();
      }
      if (!service.addFile || !file) throw new Error('this service does not take files');
      if (service.addFile(file.path, file.text) !== false) {
        // The document's own errors may be out of date too, not only its group's.
        send({ type: 'stale', doc: document.id });
        outdate(document);
      }
      return null;
    });
  };

  function work() {
    scheduled = false;
    if (disposed) return;
    const ready = waiting();
    // Chores first, all of them: whatever else waits is to be answered with the files in place.
    for (const document of ready) {
      for (const asked of document.chores.splice(0)) chore(document, asked);
    }
    const asking = ready.find((document) => document.questions.length > 0);
    const checking = ready.find(background);
    let served: Document | undefined;
    if (asking && (!checking || questionsInARow < QUESTIONS_BEFORE_A_CHECK)) {
      served = asking;
      questionsInARow = checking ? questionsInARow + 1 : 0;
      const asked = asking.questions.shift() as Ask;
      answer([asked.id], () => about(asking.service as TypeService, asked));
    } else if (checking) {
      served = checking;
      questionsInARow = 0;
      const service = checking.service as TypeService;
      if (checking.queries.length > 0) {
        const ids = checking.queries;
        checking.queries = [];
        answer(ids, () => {
          if (!service.queries) throw new Error('this service does not answer queries');
          return service.queries();
        });
      } else {
        const ids = checking.checks;
        checking.checks = [];
        answer(ids, () => service.diagnostics());
      }
    }
    // To the back of the line.
    if (served && documents.delete(served.id)) documents.set(served.id, served);
    schedule();
  }

  /** Says that what was said about the other files of a document's group may no longer hold. */
  const outdate = (changed: Document) => {
    if (!changed.grouped) return;
    for (const other of waiting()) {
      if (other !== changed && other.grouped?.group === changed.grouped.group) send({ type: 'stale', doc: other.id });
    }
  };

  /** Makes the document's service, unless the document or the worker has gone meanwhile. */
  const equip = async (document: Document, first: boolean) => {
    const gone = () => disposed || documents.get(document.id) !== document;
    let made: TypeService;
    if (document.grouped) {
      // A document already closed has left its group: a project made now would have nobody to dispose of it.
      if (gone()) return;
      const project = await projectOf(document.grouped.group);
      if (gone()) return;
      made = project.file(document.grouped.file);
    } else made = await create();
    if (gone()) return made.dispose();
    try {
      if (first) warm(made, document.source);
      if (document.source !== undefined) made.update(document.source);
    } catch (error) {
      made.dispose();
      throw error;
    }
    document.service = made;
  };

  const open = (id: number, into?: { group: string; name: string }) => {
    if (documents.has(id)) return;
    const document = blank(id, into && { group: join(into.group), file: into.name });
    documents.set(id, document);
    // After the first, so that it finds the libraries already loaded, and so that `ready` is said before `opened`.
    started.then(async () => {
      if (disposed || failure !== undefined) return;
      try {
        await equip(document, false);
      } catch (error) {
        if (documents.get(id) === document) breakDown(document, describeError(error));
        return;
      }
      if (documents.get(id) !== document || disposed) return;
      send({ type: 'opened', doc: id });
      outdate(document);
      schedule();
    });
  };

  const close = (id: number) => {
    const document = documents.get(id);
    if (!document) return;
    documents.delete(id);
    refuse(document, 'the document was closed');
    document.service?.dispose();
    if (!document.grouped) return;
    if (document.service) outdate(document);
    leave(document.grouped.group);
  };

  const update = (document: Document, source: string) => {
    if (source === document.source) return;
    document.source = source;
    for (const { id } of document.questions) send({ type: 'answer', id, superseded: true });
    document.questions = [];
    try {
      document.service?.update(source);
    } catch (error) {
      return breakDown(document, describeError(error));
    }
    if (document.service) outdate(document);
  };

  const ask = (data: Ask) => {
    const document = documents.get(data.doc);
    const reason =
      failure ??
      (data.doc === undefined ? 'the page is older than its worker; reload it' : undefined) ??
      (document ? document.failure : `no document ${data.doc} is open`);
    if (reason !== undefined || !document) return send({ type: 'error', id: data.id, error: reason as string });
    if (data.question === 'addFile' || data.question === 'imports') document.chores.push(data);
    else if (data.question === 'diagnostics') document.checks.push(data.id);
    else if (data.question === 'queries') document.queries.push(data.id);
    else if (ABOUT_A_POSITION.includes(data.question)) document.questions.push(data);
    else return send({ type: 'error', id: data.id, error: `the worker does not know the question "${data.question}"` });
    schedule();
  };

  port.onmessage = ({ data }: { data: ToWorker }) => {
    // Other code may post to the same worker.
    if (disposed || typeof data !== 'object' || data === null) return;
    if (data.type === 'ask') ask(data);
    else if (data.type === 'update') {
      const document = documents.get(data.doc);
      if (document && !document.failure) update(document, data.source);
    } else if (data.type === 'open') open(data.doc, data.group);
    else if (data.type === 'close') close(data.doc);
    else if (data.type === 'dispose') {
      disposed = true;
      for (const document of documents.values()) {
        document.service?.dispose();
        if (document.grouped) leave(document.grouped.group);
      }
      documents.clear();
    }
  };

  started = equip(documents.get(0) as Document, true).then(
    () => {
      if (disposed) return;
      send({ type: 'ready', protocol: PROTOCOL });
      schedule();
    },
    (error) => {
      failure = describeError(error);
      send({ type: 'failed', error: failure });
    },
  );
}
