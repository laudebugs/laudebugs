import {
  autocompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
  type CompletionSource,
  closeCompletion,
  completionStatus,
} from '@codemirror/autocomplete';
import { type Diagnostic, linter } from '@codemirror/lint';
import { type EditorState, type Extension, Prec, StateEffect, StateField, type Text } from '@codemirror/state';
import {
  Decoration,
  type DecorationSet,
  EditorView,
  hoverTooltip,
  type Tooltip,
  ViewPlugin,
  type ViewUpdate,
  WidgetType,
} from '@codemirror/view';
import type { TypeClient } from './client.js';

export interface TypescriptOptions {
  /** Suggestions as you type. On unless `false`; off, the editor's other completion sources are left alone. */
  completions?: boolean;
  /** Underlines under errors. On unless `false`. */
  errors?: boolean;
  /** Types on hover. On unless `false`. */
  hover?: boolean;
  /** Shows, after each `// ^?` comment, the type of the name above the caret. Off unless `true`. */
  twoslash?: boolean;
  /** How long typing must pause before errors are checked and queries answered, in milliseconds. 300 unless set. */
  errorDelayMs?: number;
}

// While the typed text still looks like the same word, or the same string's contents, CodeMirror filters the list it
// has instead of asking again.
const IN_WORD = /^#?[\p{ID_Continue}$‌‍]*$/u;
const IN_STRING = /^[^'"`\n]*$/;
// Where suggestions are asked for unbidden: after a word character, a dot, # or a quote. Not after /, which is mostly
// division or a comment; there are no other files whose paths it could complete.
const BEFORE = /(?:#?[\p{ID_Continue}$\u200c\u200d]+#?|[.#'"`])$/u;

const KINDS: Record<string, string> = {
  method: 'method',
  function: 'function',
  'local function': 'function',
  property: 'property',
  getter: 'property',
  setter: 'property',
  const: 'constant',
  let: 'variable',
  var: 'variable',
  'local var': 'variable',
  parameter: 'variable',
  class: 'class',
  interface: 'interface',
  type: 'type',
  'type parameter': 'type',
  enum: 'enum',
  module: 'namespace',
  keyword: 'keyword',
};

/** Keeps the worker's copy of the source up to date. Call it before asking anything about a state. */
export function sourceSync(client: TypeClient) {
  let sent: Text | undefined;
  const sync = (state: EditorState) => {
    if (state.doc === sent) return;
    sent = state.doc;
    client.update(state.doc.toString());
  };
  /** Sends the source next time even if unchanged: another editor may have had the client meanwhile. */
  sync.forget = () => {
    sent = undefined;
  };
  return sync;
}

type Sync = ReturnType<typeof sourceSync>;

// The editor each client serves. A client holds one source, so a second editor on the same client would be answered
// about the first one's text.
const served = new WeakMap<TypeClient, object>();
// Editors that were turned away stay so, even once the client is free, until they claim it themselves: they have
// not been sending their text.
const refused = new WeakMap<TypeClient, WeakSet<object>>();

const serves = (client: TypeClient, view: object | undefined) => {
  if (view === undefined) return true;
  const owner = served.get(client);
  return !refused.get(client)?.has(view) && (owner === undefined || owner === view);
};

/** Gives the client to one editor. Returns how to give it back, or undefined if another editor has it. */
export function claim(client: TypeClient, view: object) {
  const turnedAway = refused.get(client) ?? new WeakSet<object>();
  refused.set(client, turnedAway);
  const owner = served.get(client);
  if (owner !== undefined && owner !== view) {
    turnedAway.add(view);
    return undefined;
  }
  turnedAway.delete(view);
  served.set(client, view);
  return () => {
    if (served.get(client) === view) served.delete(client);
  };
}

export function completionSource(client: TypeClient, sync: Sync): CompletionSource {
  return async (context: CompletionContext): Promise<CompletionResult | null> => {
    const line = context.state.doc.lineAt(context.pos);
    if (!serves(client, context.view)) return null;
    if (!context.explicit && !BEFORE.test(line.text.slice(0, context.pos - line.from))) return null;
    sync(context.state);
    const found = await client.completions(context.pos).catch(() => null);
    if (!found || context.aborted) return null;
    if (found.items.length === 0) {
      // Nothing to offer about text that has since changed, as when the worker was overtaken by typing. CodeMirror
      // would wait for another keystroke after `null`; an empty result that the typing outdates makes it ask again.
      const outdated = context.view !== undefined && context.view.state.doc !== context.state.doc;
      return outdated ? { from: context.pos, options: [] } : null;
    }
    const quoted = /['"`]/.test(context.state.sliceDoc(Math.max(0, found.from - 1), found.from));
    return {
      from: found.from,
      // Only inside a string does a chosen entry replace text after the cursor.
      to: found.to === context.pos ? undefined : found.to,
      validFor: quoted ? IN_STRING : IN_WORD,
      options: found.items.map(({ label, kind, sortText }): Completion => ({ label, type: KINDS[kind], sortText })),
    };
  };
}

export function lintSource(client: TypeClient, sync: Sync) {
  return async (view: { readonly state: EditorState }): Promise<Diagnostic[]> => {
    if (!serves(client, view)) return [];
    sync(view.state);
    const { doc } = view.state;
    const found = await client.diagnostics().catch(() => []);
    // An answer about text that has since changed would underline the wrong places; another check follows.
    if (view.state.doc !== doc) return [];
    return found.map(({ from, to, severity, message }) => ({
      from: Math.min(from, doc.length),
      to: Math.min(to, doc.length),
      severity,
      message,
      source: 'TypeScript',
    }));
  };
}

export function hoverSource(client: TypeClient, sync: Sync) {
  return async (view: { readonly state: EditorState }, position: number): Promise<Tooltip | null> => {
    if (!serves(client, view)) return null;
    sync(view.state);
    const { doc } = view.state;
    const found = await client.hover(position).catch(() => null);
    if (!found || view.state.doc !== doc) return null;
    return {
      pos: found.from,
      end: found.to,
      above: true,
      create() {
        const dom = document.createElement('div');
        dom.className = 'cm-ts-hover';
        const signature = dom.appendChild(document.createElement('code'));
        signature.textContent = found.text;
        if (found.documentation) {
          dom.appendChild(document.createElement('p')).textContent = found.documentation;
        }
        return { dom };
      },
    };
  };
}

class Answer extends WidgetType {
  constructor(readonly text: string) {
    super();
  }
  eq(other: Answer) {
    return other.text === this.text;
  }
  toDOM() {
    const dom = document.createElement('span');
    dom.className = 'cm-ts-query';
    dom.textContent = this.text;
    return dom;
  }
}

const showAnswers = StateEffect.define<DecorationSet>();
const answers = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(shown, transaction) {
    for (const effect of transaction.effects) if (effect.is(showAnswers)) return effect.value;
    if (!transaction.docChanged) return shown;
    // An answer whose comment line is edited goes at once: moved along, it could land on another line.
    const { changes, startState } = transaction;
    return shown.update({ filter: (at) => !changes.touchesRange(startState.doc.lineAt(at).from, at) }).map(changes);
  },
  provide: (field) => EditorView.decorations.from(field),
});

/** Where the answers to the source's `// ^?` comments belong, or undefined if they cannot be had for this state. */
export async function answered(client: TypeClient, sync: Sync, view: { readonly state: EditorState }) {
  if (!serves(client, view)) return undefined;
  const { doc } = view.state;
  // Nothing to ask where there is no such comment.
  if (!doc.toString().includes('^?')) return Decoration.none;
  sync(view.state);
  const found = await client.queries?.().catch(() => undefined);
  if (!found || view.state.doc !== doc) return undefined;
  return Decoration.set(
    found.map(({ at, text }) =>
      Decoration.widget({ widget: new Answer(text), side: 1 }).range(Math.min(at, doc.length)),
    ),
    true,
  );
}

/** Asks about the `// ^?` comments at the start and whenever typing pauses. */
const twoslashQueries = (client: TypeClient, sync: Sync, delay: number): Extension => [
  answers,
  ViewPlugin.define((view) => {
    let gone = false;
    const run = async () => {
      const found = await answered(client, sync, view);
      if (gone || !found || (found === Decoration.none && view.state.field(answers) === Decoration.none)) return;
      view.dispatch({ effects: showAnswers.of(found) });
    };
    let timer = setTimeout(run, 0);
    return {
      update(update: ViewUpdate) {
        if (!update.docChanged) return;
        clearTimeout(timer);
        timer = setTimeout(run, delay);
      },
      destroy() {
        gone = true;
        clearTimeout(timer);
      },
    };
  }),
];

/** Escape with suggestions open closes them and goes no further, so the page around the editor does not react too. */
const escapeStays = Prec.highest(
  EditorView.domEventHandlers({
    keydown(event, view) {
      // Only a list that shows, greyed while it is refetched included. While a first one is merely being fetched there
      // is nothing to see, and the key is the page's.
      const showing = completionStatus(view.state) === 'active' || view.dom.querySelector('.cm-tooltip-autocomplete');
      if (event.key !== 'Escape' || !showing) return false;
      closeCompletion(view);
      event.preventDefault();
      event.stopPropagation();
      return true;
    },
  }),
);

const theme = EditorView.baseTheme({
  '.cm-ts-hover': { padding: '4px 8px', maxWidth: '40em', whiteSpace: 'pre-wrap' },
  '.cm-ts-hover p': { margin: '4px 0 0' },
  '.cm-ts-query': { paddingLeft: '1ch', opacity: '0.7', fontStyle: 'italic' },
});

/**
 * Suggestions, error underlines and types on hover for a TypeScript editor, each of which can be switched off. The
 * editor still needs a language extension for highlighting. The suggestions replace any other completion source.
 *
 * Give each editor its own client: `client.open()` makes more on the same worker. A second editor on a client that is
 * in use gets no answers, and an error in the console says why.
 */
export function typescript(client: TypeClient, options: TypescriptOptions = {}): Extension {
  const { completions = true, errors = true, hover = true, twoslash = false, errorDelayMs = 300 } = options;
  if (!completions && !errors && !hover && !twoslash) return [];
  const sync = sourceSync(client);
  const follow = ViewPlugin.define((view) => {
    const release = claim(client, view);
    if (release) {
      sync.forget();
      sync(view.state);
    } else console.error('typescript(client): this client already serves another editor; use client.open() for each');
    return {
      update(update: ViewUpdate) {
        if (release && update.docChanged) sync(update.state);
      },
      destroy: () => release?.(),
    };
  });
  return [
    follow,
    completions ? [escapeStays, autocompletion({ override: [completionSource(client, sync)] })] : [],
    errors ? linter(lintSource(client, sync), { delay: errorDelayMs }) : [],
    hover ? hoverTooltip(hoverSource(client, sync)) : [],
    twoslash ? twoslashQueries(client, sync, errorDelayMs) : [],
    theme,
  ];
}
