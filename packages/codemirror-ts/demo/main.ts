import { defaultKeymap } from '@codemirror/commands';
import { javascript } from '@codemirror/lang-javascript';
import { EditorView, keymap, lineNumbers } from '@codemirror/view';
import { typescript } from '../src/codemirror.js';
import { connect } from '../src/index.js';

const worker = new Worker('worker.js', { type: 'module' });
const client = connect(worker);
const status = document.querySelector('#status') as HTMLElement;
client.ready.then(
  () => (status.textContent = 'TypeScript is ready.'),
  (error: Error) => (status.textContent = error.message),
);

const doc = `// Type "total." to see suggestions; hover a name to see its type.
const total: number = 1;
const label: string = total;
`;
const view = new EditorView({
  doc,
  parent: document.querySelector('#editor') as HTMLElement,
  extensions: [lineNumbers(), javascript({ typescript: true }), keymap.of(defaultKeymap), typescript(client)],
});
// For trying things from the console.
Object.assign(globalThis, { view });
