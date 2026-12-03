import { autocompletion, type CompletionContext } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { javascript } from '@codemirror/lang-javascript';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers } from '@codemirror/view';
import { typescript } from '../src/codemirror.js';
import { connect } from '../src/index.js';

const doc = `// Type "total." to see suggestions; hover a name to see its type.
const total: number = 1;
const label: string = total;
`;
// Added with ?on=twoslash.
const query = `const pair = [total, label] as const;
//    ^?
`;

// ?editors=4 shows four, to see what several on a page cost.
const count = Math.min(Math.max(Number(new URLSearchParams(location.search).get('editors') ?? 1) || 1, 1), 16);
// ?linked shows two editors in one group, the second importing the first.
const linked = new URLSearchParams(location.search).has('linked');
const modules = [
  { name: 'prices.ts', doc: 'export const price: number = 1;\nexport const discount: number = 0.5;\n' },
  {
    name: 'main.ts',
    doc: "import { price } from './prices';\nconst total: number = price * 2;\nconst seen = price;\n//    ^?\n",
  },
];
// ?off=completions,errors,hover switches features off; ?on=twoslash switches on those that start off.
const switches = (parameter: string, value: boolean) =>
  (new URLSearchParams(location.search).get(parameter)?.split(',') ?? []).map((name) => [name, value]);
const features = Object.fromEntries([...switches('off', false), ...switches('on', true)]);
// ?own=completions gives the editor a list of suggestions that is not this package's.
const own = new URLSearchParams(location.search).has('own')
  ? autocompletion({
      override: [(context: CompletionContext) => ({ from: context.pos - 2, options: [{ label: 'ownSuggestion' }] })],
    })
  : [];
// ?render=custom draws the hover and the details the demo's own way.
const boxed = (className: string, text: string) =>
  Object.assign(document.createElement('div'), { className, textContent: text });
const drawing =
  new URLSearchParams(location.search).get('render') === 'custom'
    ? {
        renderHover: ({ text }: { text: string }) => boxed('demo-hover', `Type: ${text}`),
        renderDetails: ({ signature }: { signature: string }) => boxed('demo-details', `Signature: ${signature}`),
      }
    : {};
const parent = document.querySelector('#editor') as HTMLElement;

const started = performance.now();
// One worker for the page; each further editor opens a document of its own on it.
const first = connect(new Worker('worker.js', { type: 'module' }));
const editors = Array.from({ length: linked ? modules.length : count }, (_, i) => {
  const module = linked ? modules[i] : undefined;
  // The first client's document is in no group, so linked editors each open their own.
  const client = module ? first.open({ group: 'demo', name: module.name }) : i === 0 ? first : first.open();
  const view = new EditorView({
    doc: module?.doc ?? (features.twoslash ? doc + query : doc),
    parent,
    extensions: [
      lineNumbers(),
      javascript({ typescript: true }),
      history(),
      keymap.of([...defaultKeymap, ...historyKeymap]),
      typescript(client, {
        ...features,
        ...drawing,
        onDefinition: (found) => Object.assign(globalThis, { elsewhere: found }),
      }),
      own,
      // ?multi lets the editor hold several selections, as basicSetup does.
      EditorState.allowMultipleSelections.of(new URLSearchParams(location.search).has('multi')),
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
