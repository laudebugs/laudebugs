import {
  autocompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
  type CompletionSource,
  closeCompletion,
  completionStatus,
  insertCompletionText,
  pickedCompletion,
} from '@codemirror/autocomplete';
import { type Diagnostic, linter } from '@codemirror/lint';
import {
  type EditorState,
  type Extension,
  Prec,
  StateEffect,
  StateField,
  type Text,
  type TransactionSpec,
} from '@codemirror/state';
import {
  Decoration,
  type DecorationSet,
  EditorView,
  hoverTooltip,
  keymap,
  showTooltip,
  type Tooltip,
  ViewPlugin,
  type ViewUpdate,
  WidgetType,
} from '@codemirror/view';
import type { TypeClient } from './client.js';
import type { CompletionName, Definition, Details, Hover, SignatureHelp } from './service.js';

export interface TypescriptOptions {
  /** Suggestions as you type. On unless `false`; off, the editor's other completion sources are left alone. */
  completions?: boolean;
  /** The signature and documentation of the selected suggestion, beside the list. On unless `false`. */
  details?: boolean;
  /**
   * Also suggests what the other files of the group, and supplied packages already imported, export, and imports the
   * one chosen. Off unless `true`; needs
   * suggestions on.
   */
  autoImport?: boolean;
  /**
   * Draws a suggestion's details in place of the default. Text from a documentation comment is the author's: insert it
   * as text, not as HTML. The default is drawn if this throws or returns no element.
   */
  renderDetails?: (details: Details) => HTMLElement;
  /**
   * The signature of the call being typed, opened by `(` and `,` or by Mod-Shift-Space, and closed by Escape, by
   * leaving the call or when the editor loses focus. On unless `false`.
   */
  signatureHelp?: boolean;
  /** Mod-click or F12 on a name selects where the source defines it. On unless `false`. */
  definition?: boolean;
  /**
   * Called when a name is defined outside the source: in a library, the globals, a supplied file or another file of the
   * group. The
   * extension opens nothing itself.
   */
  onDefinition?: (definition: Definition) => void;
  /** Underlines under errors. On unless `false`. */
  errors?: boolean;
  /** Types on hover. On unless `false`. */
  hover?: boolean;
  /** Draws the hover in place of the default, under the same terms as `renderDetails`. */
  renderHover?: (hover: Hover) => HTMLElement;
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

// CodeMirror draws an icon for the type of a suggestion; every kind TypeScript names is given the nearest.
export const KINDS: Record<string, string> = {
  '': 'text',
  warning: 'text',
  string: 'text',
  label: 'text',
  link: 'text',
  'link name': 'text',
  'link text': 'text',
  keyword: 'keyword',
  script: 'namespace',
  module: 'namespace',
  directory: 'namespace',
  'external module name': 'namespace',
  class: 'class',
  'local class': 'class',
  interface: 'interface',
  type: 'type',
  'type parameter': 'type',
  'primitive type': 'type',
  enum: 'enum',
  'enum member': 'enum',
  method: 'method',
  constructor: 'method',
  call: 'method',
  construct: 'method',
  function: 'function',
  'local function': 'function',
  property: 'property',
  getter: 'property',
  setter: 'property',
  accessor: 'property',
  index: 'property',
  'JSX attribute': 'property',
  const: 'constant',
  using: 'constant',
  'await using': 'constant',
  let: 'variable',
  var: 'variable',
  'local var': 'variable',
  parameter: 'variable',
  alias: 'variable',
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

/** The application's drawing of a value, or ours where it has none or its own fails. */
function drawn<Value>(value: Value, ours: (value: Value) => HTMLElement, theirs?: (value: Value) => HTMLElement) {
  if (theirs) {
    try {
      const made = theirs(value);
      // Anything else, which only untyped code can return, would take CodeMirror's tooltips down with it.
      if (made?.nodeType === 1) return made;
      throw new TypeError('the renderer did not return an element');
    } catch (error) {
      console.error('codemirror-ts: a custom renderer failed', error);
    }
  }
  return ours(value);
}

/** Draws details as text; a documentation comment is the author's, and is never read as HTML. */
function draw({ signature, documentation, tags }: Details) {
  const dom = document.createElement('div');
  dom.className = 'cm-ts-details';
  dom.appendChild(document.createElement('code')).textContent = signature;
  if (documentation) dom.appendChild(document.createElement('p')).textContent = documentation;
  for (const { name, text } of tags) {
    dom.appendChild(document.createElement('p')).textContent = text ? `@${name} ${text}` : `@${name}`;
  }
  return dom;
}

/** Asks about one suggestion when it is selected, about the text as it is by then. */
export async function detailsOf(
  client: TypeClient,
  sync: Sync,
  view: { readonly state: EditorState },
  entry: CompletionName,
) {
  if (!serves(client, view)) return null;
  sync(view.state);
  const { doc, selection } = view.state;
  const found = await client.details?.(selection.main.head, entry).catch(() => null);
  return found && view.state.doc === doc ? found : null;
}

/** Suggestions accepted and waiting to hear what to import, each with where its word is by now. */
const awaiting = StateEffect.define<{ key: object; from: number; to: number } | { key: object; done: true }>();
export const awaited = StateField.define<ReadonlyMap<object, { from: number; to: number }>>({
  create: () => new Map(),
  update(held, { effects, docChanged, changes }) {
    let next = held;
    if (docChanged && held.size > 0) {
      next = new Map(
        [...held].map(([key, { from, to }]) => [key, { from: changes.mapPos(from, -1), to: changes.mapPos(to, 1) }]),
      );
    }
    for (const effect of effects) {
      if (!effect.is(awaiting)) continue;
      const copy = new Map(next);
      if ('done' in effect.value) copy.delete(effect.value.key);
      else copy.set(effect.value.key, { from: effect.value.from, to: effect.value.to });
      next = copy;
    }
    return next;
  },
});

const WORD = /^[\p{ID_Continue}$\u200c\u200d]*/u;

/**
 * Inserts a suggestion from another module and what imports it, as one change, once the worker has said what that is.
 * Where the text has changed meanwhile only the name goes in, and nothing where its word is no longer being typed.
 */
export async function importing(
  client: TypeClient,
  sync: Sync,
  view: Movable,
  completion: Completion,
  entry: CompletionName,
  from: number,
  to: number,
) {
  if (!serves(client, view)) return;
  const key = {};
  const asked = view.state.doc;
  const typed = view.state.sliceDoc(from, to);
  view.dispatch({ effects: awaiting.of({ key, from, to }) });
  sync(view.state);
  const found = await client.details?.(to, entry).catch(() => null);
  const now = view.state.field(awaited, false)?.get(key);
  if (!now) return;
  const done = awaiting.of({ key, done: true });
  const unchanged = view.state.doc === asked;
  let end = now.to;
  if (!unchanged) {
    // What has been typed onto the word is part of it; whatever follows the word stays.
    const word = WORD.exec(view.state.sliceDoc(now.from, now.to))?.[0] ?? '';
    const still = word === typed || (word.startsWith(typed) && entry.label.startsWith(word));
    if (!still || (typed !== '' && word === '')) return view.dispatch({ effects: done });
    end = now.from + word.length;
  }
  const { main } = view.state.selection;
  // With the cursor still after the word, every cursor is completed, as for any suggestion. One that has gone elsewhere
  // stays there.
  const name =
    main.empty && main.head === end
      ? insertCompletionText(view.state, entry.label, now.from, end)
      : { changes: { from: now.from, to: end, insert: entry.label } };
  view.dispatch(
    // First, so that an import and a word at the same place come out in that order.
    { changes: unchanged ? (found?.edits ?? []) : [], effects: done },
    { ...name, annotations: pickedCompletion.of(completion), userEvent: 'input.complete' },
  );
}

export function completionSource(
  client: TypeClient,
  sync: Sync,
  {
    details = true,
    renderDetails,
    autoImport,
  }: Pick<TypescriptOptions, 'details' | 'renderDetails' | 'autoImport'> = {},
): CompletionSource {
  return async (context: CompletionContext): Promise<CompletionResult | null> => {
    const line = context.state.doc.lineAt(context.pos);
    if (!serves(client, context.view)) return null;
    if (!context.explicit && !BEFORE.test(line.text.slice(0, context.pos - line.from))) return null;
    sync(context.state);
    // Without details there is no learning what to import.
    const imports = autoImport && client.details !== undefined;
    const found = await client.completions(context.pos, imports ? { autoImport: true } : undefined).catch(() => null);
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
      options: found.items.map(({ label, kind, sortText, source, data }): Completion => {
        const option: Completion = { label, type: KINDS[kind], sortText };
        const { view } = context;
        if (imports && source !== undefined) {
          // Shown beside the name, to tell two of one name apart. A source ending in / is TypeScript's own mark, such as
          // the one on a name whose import must stop being type-only.
          if (!source.endsWith('/')) option.detail = source;
          option.apply = (editor, completion, from, to) => {
            closeCompletion(editor);
            void importing(client, sync, editor, completion, { label, source, data }, from, to);
          };
        }
        if (details && client.details && view) {
          option.info = async () => {
            const about = await detailsOf(client, sync, view, { label, source, data });
            return about && drawn(about, draw, renderDetails);
          };
        }
        return option;
      }),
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

function drawHover({ text, documentation }: Hover) {
  const dom = document.createElement('div');
  dom.className = 'cm-ts-hover';
  dom.appendChild(document.createElement('code')).textContent = text;
  if (documentation) dom.appendChild(document.createElement('p')).textContent = documentation;
  return dom;
}

export function hoverSource(client: TypeClient, sync: Sync, render?: TypescriptOptions['renderHover']) {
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
      create: () => ({ dom: drawn(found, drawHover, render) }),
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

/** Marks a transaction by which a file the editor may import has changed. */
const outdated = StateEffect.define<null>();
const isOutdated = (update: ViewUpdate) =>
  update.transactions.some((transaction) => transaction.effects.some((effect) => effect.is(outdated)));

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
        if (!update.docChanged && !isOutdated(update)) return;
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

function drawSignature({ signatures, active, parameter }: SignatureHelp) {
  const dom = document.createElement('div');
  dom.className = 'cm-ts-signature';
  if (signatures.length > 1)
    dom.appendChild(document.createElement('small')).textContent = `${active + 1}/${signatures.length} `;
  const code = dom.appendChild(document.createElement('code'));
  const text = signatures[active] as string;
  if (!parameter) code.textContent = text;
  else {
    code.append(text.slice(0, parameter.from));
    code.appendChild(document.createElement('strong')).textContent = text.slice(parameter.from, parameter.to);
    code.append(text.slice(parameter.to));
  }
  return dom;
}

export const openHint = StateEffect.define<null>();
const closeHint = StateEffect.define<null>();
const showHint = StateEffect.define<{ at: number; help: SignatureHelp } | null>();
const hint = StateField.define<Tooltip | null>({
  create: () => null,
  update(shown, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(closeHint)) return null;
      if (effect.is(showHint)) {
        const next = effect.value;
        // Above the line, so that the list of suggestions below it stays clear.
        return next && { pos: next.at, above: true, create: () => ({ dom: drawSignature(next.help) }) };
      }
    }
    return shown && transaction.docChanged ? { ...shown, pos: transaction.changes.mapPos(shown.pos) } : shown;
  },
  provide: (field) => showTooltip.from(field),
});

/** The signature of the call at the cursor, or undefined if it cannot be had for the editor as it now is. */
export async function signatureAt(
  client: TypeClient,
  sync: Sync,
  view: { readonly state: EditorState },
): Promise<{ at: number; help: SignatureHelp } | null | undefined> {
  if (!serves(client, view)) return null;
  sync(view.state);
  const { doc, selection } = view.state;
  const at = selection.main.head;
  const help = await client.signatureHelp?.(at).catch(() => null);
  if (view.state.doc !== doc || view.state.selection.main.head !== at) return undefined;
  return help ? { at, help } : null;
}

/** Whether an update is the reader typing the start of a call or of its next argument. */
const startsArgument = (update: ViewUpdate) =>
  update.transactions.some((transaction) => {
    let found = false;
    if (transaction.isUserEvent('input.type')) {
      transaction.changes.iterChanges((_from, _to, _a, _b, inserted) => {
        found ||= /[(,]/.test(inserted.toString());
      });
    }
    return found;
  });

/** Asks nothing until a hint is wanted, then follows the cursor until it leaves the call. */
const signatureHints = (client: TypeClient, sync: Sync): Extension => [
  hint,
  ViewPlugin.define((view) => {
    let wanted = false;
    let gone = false;
    let asking = false;
    let outdated = false;
    // One question at a time: while it is out, however often the editor changes, one more follows it.
    const ask = async () => {
      if (asking) {
        outdated = true;
        return;
      }
      asking = true;
      try {
        do {
          outdated = false;
          const found = await signatureAt(client, sync, view);
          if (gone || !wanted) break;
          if (outdated || found === undefined) continue;
          wanted = found !== null;
          if (found || view.state.field(hint)) view.dispatch({ effects: showHint.of(found) });
        } while (outdated);
      } finally {
        // Also when a client of the application's own throws.
        asking = false;
      }
    };
    return {
      update(update: ViewUpdate) {
        const effects = update.transactions.flatMap((transaction) => transaction.effects);
        if (effects.some((effect) => effect.is(closeHint))) wanted = false;
        const opened = effects.some((effect) => effect.is(openHint)) || startsArgument(update);
        if (opened) wanted = true;
        if (update.focusChanged && !update.view.hasFocus && wanted) {
          wanted = false;
          // Not during an update, which is when focus is reported.
          queueMicrotask(() => !gone && update.view.dispatch({ effects: closeHint.of(null) }));
        }
        // Asked after the update is over, so that the answer is not dispatched within it.
        if (wanted && (opened || update.docChanged || update.selectionSet)) queueMicrotask(ask);
      },
      destroy() {
        gone = true;
      },
    };
  }),
  keymap.of([
    {
      key: 'Mod-Shift-Space',
      run(view) {
        view.dispatch({ effects: openHint.of(null) });
        return true;
      },
    },
  ]),
  // A keymap below the one that closes a list of suggestions, ours or another extension's, so that Escape closes the
  // list first and the hint next.
  Prec.high(
    keymap.of([
      {
        // Not `key` with `stopPropagation`: CodeMirror would then keep every handled Escape from the page, hint or no.
        any(view, event) {
          if (event.key !== 'Escape' || !view.state.field(hint)) return false;
          view.dispatch({ effects: closeHint.of(null) });
          event.stopPropagation();
          return true;
        },
      },
    ]),
  ),
];

/** The part of an editor that going to a definition needs. */
interface Movable {
  readonly state: EditorState;
  dispatch(...specs: TransactionSpec[]): void;
}

/** Selects the definition of the name at a position, or hands it on where it is not in the source. */
export async function goToDefinition(
  client: TypeClient,
  sync: Sync,
  view: Movable,
  position: number,
  elsewhere?: (definition: Definition) => void,
) {
  if (!serves(client, view)) return;
  sync(view.state);
  const { doc, selection } = view.state;
  const found = await client.definition?.(position).catch(() => []);
  // The reader has moved on: leave them where they are.
  if (view.state.doc !== doc || !view.state.selection.eq(selection)) return;
  const here = found?.find((definition) => definition.here);
  if (here) {
    view.dispatch({ selection: { anchor: here.from, head: here.to }, scrollIntoView: true });
  } else if (found?.[0]) elsewhere?.(found[0]);
}

const definitions = (client: TypeClient, sync: Sync, elsewhere?: (definition: Definition) => void): Extension => {
  // Where the button went down: a drag ends in a click too, and what it selected is the reader's.
  let pressed = { x: 0, y: 0 };
  const handlers = EditorView.domEventHandlers({
    mousedown(event) {
      pressed = { x: event.clientX, y: event.clientY };
      return false;
    },
    // The click, which follows the mouse-up, so that the editor has finished moving the cursor. Left to the editor
    // too: where there is no definition, the click has done what it usually does.
    click(event, view) {
      if (event.button !== 0 || !(event.metaKey || event.ctrlKey)) return false;
      // Not a drag, and not the second click of a double-click, which has selected a word.
      if (event.detail > 1 || Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > 4) return false;
      const position = view.posAtCoords({ x: event.clientX, y: event.clientY });
      const at = position === null ? null : view.coordsAtPos(position);
      // Not a click in the empty space after a line, whose nearest position is the line's last.
      if (position === null || !at || Math.abs(event.clientX - at.left) > 2 * view.defaultCharacterWidth) return false;
      void goToDefinition(client, sync, view, position, elsewhere);
      return false;
    },
  });
  const keys = keymap.of([
    {
      key: 'F12',
      run(view) {
        // Left to any other binding of the key where this one cannot answer.
        if (!client.definition || !serves(client, view)) return false;
        void goToDefinition(client, sync, view, view.state.selection.main.head, elsewhere);
        return true;
      },
    },
  ]);
  return [handlers, keys];
};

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
  '.cm-ts-details': { whiteSpace: 'pre-wrap', maxWidth: '40em' },
  '.cm-ts-signature': { padding: '4px 8px', maxWidth: '40em', whiteSpace: 'pre-wrap' },
  '.cm-ts-signature strong': { textDecoration: 'underline' },
  '.cm-ts-details p': { margin: '4px 0 0' },
  '.cm-ts-query': { paddingLeft: '1ch', opacity: '0.7', fontStyle: 'italic' },
});

/**
 * Suggestions, signature help, go to definition, error underlines and types on hover for a TypeScript editor, each of which can be switched off. The
 * editor still needs a language extension for highlighting. The suggestions replace any other completion source.
 *
 * Give each editor its own client: `client.open()` makes more on the same worker. A second editor on a client that is
 * in use gets no answers, and an error in the console says why.
 */
export function typescript(client: TypeClient, options: TypescriptOptions = {}): Extension {
  const { completions = true, details = true, errors = true, hover = true } = options;
  const { definition = true, signatureHelp = true, twoslash = false, errorDelayMs = 300 } = options;
  if (!completions && !definition && !errors && !hover && !signatureHelp && !twoslash) return [];
  const sync = sourceSync(client);
  const follow = ViewPlugin.define((view) => {
    const release = claim(client, view);
    if (release) {
      sync.forget();
      sync(view.state);
    } else console.error('typescript(client): this client already serves another editor; use client.open() for each');
    let gone = false;
    // Errors and queries are asked about again once the other file has been still for as long as typing must be.
    const stop =
      release && (errors || twoslash)
        ? client.onStale?.(() =>
            // Later, in case a client of the application's own calls this while the editor is updating.
            queueMicrotask(() => {
              if (!gone) view.dispatch({ effects: outdated.of(null) });
            }),
          )
        : undefined;
    return {
      update(update: ViewUpdate) {
        if (release && update.docChanged) sync(update.state);
      },
      destroy() {
        gone = true;
        stop?.();
        release?.();
      },
    };
  });
  return [
    follow,
    completions
      ? [
          escapeStays,
          options.autoImport ? awaited : [],
          autocompletion({
            override: [
              completionSource(client, sync, {
                details,
                renderDetails: options.renderDetails,
                autoImport: options.autoImport,
              }),
            ],
          }),
        ]
      : [],
    signatureHelp ? signatureHints(client, sync) : [],
    definition ? definitions(client, sync, options.onDefinition) : [],
    errors ? linter(lintSource(client, sync), { delay: errorDelayMs, needsRefresh: isOutdated }) : [],
    hover ? hoverTooltip(hoverSource(client, sync, options.renderHover)) : [],
    twoslash ? twoslashQueries(client, sync, errorDelayMs) : [],
    theme,
  ];
}
