import { describeError, type FromWorker, type Port, type ToWorker, timers } from './protocol.js';
import type { TypeService } from './service.js';

export interface ServeOptions {
  /** Runs the next waiting job after messages that have already arrived. For tests. */
  defer?: (run: () => void) => void;
}

type Ask = Extract<ToWorker, { type: 'ask' }>;

// A first completion and error check cost far more than later ones, so they are paid before anyone asks.
const WARM_UP = 'const warmUp = 1;\nwarmUp.';

const warm = (service: TypeService) => {
  service.update(WARM_UP);
  service.completions(WARM_UP.length);
  service.diagnostics();
};

/**
 * The worker side. `create` is the application's, so it chooses TypeScript and the libraries. Call this while the
 * worker script first runs: messages that arrive before a listener is set are lost.
 *
 * Questions are answered one at a time, completions and hovers first. Only one error check ever waits: further
 * requests for one join it and receive the same answer, about the newest source.
 */
export function serve(port: Port, create: () => TypeService | Promise<TypeService>, options: ServeOptions = {}) {
  const defer = options.defer ?? ((run: () => void) => void timers.setTimeout(run, 0));
  const send = (message: FromWorker) => port.postMessage(message);

  let service: TypeService | undefined;
  let failure: string | undefined;
  let source = '';
  let disposed = false;
  let scheduled = false;
  const questions: Ask[] = [];
  let checks: number[] = [];

  const schedule = () => {
    if (scheduled || disposed || !service || (questions.length === 0 && checks.length === 0)) return;
    scheduled = true;
    defer(work);
  };

  const answer = (ids: number[], run: (current: TypeService) => Extract<FromWorker, { type: 'answer' }>['result']) => {
    try {
      const result = run(service as TypeService);
      for (const id of ids) send({ type: 'answer', id, result });
    } catch (error) {
      for (const id of ids) send({ type: 'error', id, error: describeError(error) });
    }
  };

  function work() {
    scheduled = false;
    if (disposed) return;
    const next = questions.shift();
    if (next) {
      const { question, position } = next;
      answer([next.id], (current) => (question === 'hover' ? current.hover(position) : current.completions(position)));
    } else if (checks.length > 0) {
      const waiting = checks;
      checks = [];
      answer(waiting, (current) => current.diagnostics());
    }
    schedule();
  }

  port.onmessage = ({ data }: { data: ToWorker }) => {
    // Other code may post to the same worker.
    if (disposed || typeof data !== 'object' || data === null) return;
    if (data.type === 'update') {
      source = data.source;
      try {
        service?.update(source);
      } catch (error) {
        failure = describeError(error);
        send({ type: 'failed', error: failure });
      }
    } else if (data.type === 'ask') {
      if (failure !== undefined) return send({ type: 'error', id: data.id, error: failure });
      if (data.question === 'diagnostics') checks.push(data.id);
      else questions.push(data);
      schedule();
    } else if (data.type === 'dispose') {
      disposed = true;
      service?.dispose();
    }
  };

  const start = async () => {
    const made = await create();
    if (disposed) return made.dispose();
    try {
      warm(made);
      made.update(source);
    } catch (error) {
      made.dispose();
      throw error;
    }
    service = made;
    send({ type: 'ready' });
    schedule();
  };

  start().catch((error) => {
    failure = describeError(error);
    send({ type: 'failed', error: failure });
  });
}
