import { defaultKeymap } from '@codemirror/commands';
import { javascript } from '@codemirror/lang-javascript';
import { EditorView, keymap, lineNumbers } from '@codemirror/view';
import { typescript } from '../src/codemirror.js';
import { connect } from '../src/index.js';

const doc = `// Type "total." to see suggestions; hover a name to see its type.
const total: number = 1;
const label: string = total;
`;

// ?editors=4 shows four, to see what several on a page cost.
const count = Math.min(Math.max(Number(new URLSearchParams(location.search).get('editors') ?? 1) || 1, 1), 16);
// ?off=completions,errors,hover switches features off.
const off = new URLSearchParams(location.search).get('off')?.split(',') ?? [];
const features = Object.fromEntries(off.map((name) => [name, false]));
const parent = document.querySelector('#editor') as HTMLElement;

const started = performance.now();
// One worker for the page; each further editor opens a document of its own on it.
const first = connect(new Worker('worker.js', { type: 'module' }));
const editors = Array.from({ length: count }, (_, i) => {
  const client = i === 0 ? first : first.open();
  const view = new EditorView({
    doc,
    parent,
    extensions: [
      lineNumbers(),
      javascript({ typescript: true }),
      keymap.of(defaultKeymap),
      typescript(client, features),
    ],
  });
  return { view, client };
});

const status = document.querySelector('#status') as HTMLElement;
Promise.all(editors.map(({ client }) => client.ready)).then(
  () => {
    // From starting the worker until every document answers; the benchmark reads it.
    Object.assign(globalThis, { readyMs: performance.now() - started });
    status.textContent = 'TypeScript is ready.';
  },
  (error: Error) => (status.textContent = error.message),
);

// For the browser checks, and for trying things from the console.
Object.assign(globalThis, { editors, view: editors[0]?.view, client: editors[0]?.client });
