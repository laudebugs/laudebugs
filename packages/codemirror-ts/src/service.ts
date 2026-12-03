import type ts from 'typescript';

export interface Diagnostic {
  /** Offsets into the source, from inclusive and to exclusive. */
  from: number;
  to: number;
  severity: 'error' | 'warning' | 'info';
  message: string;
  /** TypeScript's error number. */
  code: number;
}

export interface Completion {
  label: string;
  /** TypeScript's kind of the entry, such as `method`, `property`, `const` or `keyword`. */
  kind: string;
  /** Entries sort by this, then by label. */
  sortText: string;
  /** Where TypeScript would import the name from, and what it needs to find it again. Pass both back to `details`. */
  source?: string;
  data?: unknown;
}

/** What names one completion, to ask for its details. */
export type CompletionName = Pick<Completion, 'label' | 'source' | 'data'>;

/**
 * A change to the source. The offsets of several are all into the unchanged source: apply them together, those at the
 * same place in the order given.
 */
export interface TextEdit {
  from: number;
  to: number;
  insert: string;
}

export interface CompletionOptions {
  /** Also offer what other modules export. Each such suggestion has a `source`; its details say what to import. */
  autoImport?: boolean;
}

/** More about one completion. */
export interface Details {
  /** Such as `(method) Number.toFixed(fractionDigits?: number): string`. */
  signature: string;
  documentation: string;
  /** The tags of its documentation comment, such as `param` or `deprecated`. */
  tags: { name: string; text: string }[];
  /** For a suggestion from another module, the changes to the source that import it; absent where there are none. */
  edits?: TextEdit[];
}

export interface Completions {
  /** The text a chosen entry replaces: from inclusive, to exclusive. */
  from: number;
  /** The position asked about. Inside a string literal with suggested values, the end of its contents. */
  to: number;
  items: Completion[];
}

export interface Hover {
  from: number;
  to: number;
  /** The signature, such as `const total: number`. */
  text: string;
  documentation: string;
}

/** The answer to one `// ^?` comment. */
export interface Query {
  /** Where the comment's line ends: the place to show the answer. */
  at: number;
  /** The signature on one line, cut off if very long. */
  text: string;
}

/** The signatures of the call around a position. */
export interface SignatureHelp {
  /** Each on one line, such as `pad(text: string, width: number): string`. */
  signatures: string[];
  /** The one that fits what is typed. */
  active: number;
  /** The parameter being typed, as offsets into the active signature. */
  parameter: { from: number; to: number } | null;
}

/** Where a name is defined. */
export interface Definition {
  /**
   * The source's own file name, `globals.d.ts`, a library such as `lib.es5.d.ts`, another file of the project, such as
   * `other.ts`, or a supplied one, such as `lib/check.ts` or `node_modules/pkg/index.d.ts`.
   */
  file: string;
  /** Whether that is the source itself, so that the offsets are into it. */
  here: boolean;
  /** The defining name, as offsets into that file. */
  from: number;
  to: number;
}

export interface TypeServiceOptions {
  /** The TypeScript module, so the application chooses the version and how it is loaded. */
  ts: typeof ts;
  /** Library files by name, as `collectLibs` returns them. */
  libs: ReadonlyMap<string, string>;
  /** Extra declarations the code may rely on, such as a `console` when no DOM library is loaded. */
  globals?: string;
  /**
   * Added to the defaults of strict, ES2022, ES modules and, where `module` allows it, a bundler's resolution. `lib`,
   * `noLib`, `types`, `noEmit`, `preserveSymlinks` and `moduleDetection` are set by the service and cannot be changed.
   */
  compilerOptions?: ts.CompilerOptions;
  /** Where the source is: a relative path ending in `.ts` or `.tsx`, such as `main.ts` or `examples/a.ts`. */
  fileName?: string;
  /** Files the source may import, by path, as for `addFile`. */
  files?: ReadonlyMap<string, string>;
  /**
   * Paths that stand for other paths, such as the links pnpm makes: each maps a path with a `node_modules` part to the
   * path it leads to, and covers everything under it. The README says how they are followed. They cannot change once the
   * service is made.
   */
  links?: ReadonlyMap<string, string>;
  /**
   * Give several services the same registry, made with `ts.createDocumentRegistry(true)`, and those whose `target`,
   * `module` and `jsx` options match parse each library once between them. Each service still sees only its own source, globals and supplied files.
   */
  registry?: ts.DocumentRegistry;
}

/** Answers about one source file. Every result is plain data, so it can cross a `postMessage`. */
export interface TypeService {
  update(source: string): void;
  diagnostics(): Diagnostic[];
  completions(position: number, options?: CompletionOptions): Completions;
  hover(position: number): Hover | null;
  /** Answers every `// ^?` comment. */
  queries?(): Query[];
  /** More about one of the completions at a position, or null if there is none of that name. */
  details?(position: number, entry: CompletionName): Details | null;
  /**
   * The call whose arguments surround a position, or null outside one, and in the `{ }` body of a function passed as
   * an argument.
   */
  signatureHelp?(position: number): SignatureHelp | null;
  /** Where the name at a position is defined; empty where there is none. */
  definition?(position: number): Definition[];
  /**
   * Adds a file the source may import, or replaces it, at a relative path such as `lib/check.ts` or
   * `node_modules/pkg/index.d.ts`; the README says which paths are refused. Imports are resolved among these as a
   * bundler would; nothing is fetched. In a project, every file sees it. While a file of the project is at that path,
   * that file keeps its own text; once it is disposed of, importers see the supplied text.
   */
  addFile?(path: string, text: string): boolean | undefined;
  /**
   * The packages the source imports, such as `lodash` or `@scope/name`, whether or not their types are known. Not
   * `node:` names, which adding a package for the name does not answer; declare those through `globals`.
   */
  imports?(): string[];
  dispose(): void;
}

/**
 * Several source files that can import one another, by relative path, under one language service. Disposing of a file's
 * service takes the file out of the project; disposing of the project ends them all.
 */
export interface TypeProject {
  /**
   * Adds a file at a relative path ending in `.ts` or `.tsx`, which is no other file's, whatever the case of its
   * letters. It is empty, or holds the text of the file supplied at that path.
   */
  file(name: string): FullTypeService;
  /** As `TypeService.addFile`. Optional, for a project of your own. */
  addFile?(path: string, text: string): boolean | undefined;
  dispose(): void;
}

/** What `createTypeProject` returns. */
export interface FullTypeProject extends TypeProject {
  /** Returns whether anything changed. */
  addFile(path: string, text: string): boolean;
}

/** What `createTypeService` returns: a service with every feature. */
export interface FullTypeService extends TypeService {
  queries(): Query[];
  details(position: number, entry: CompletionName): Details | null;
  signatureHelp(position: number): SignatureHelp | null;
  definition(position: number): Definition[];
  /** Returns whether anything changed. */
  addFile(path: string, text: string): boolean;
  imports(): string[];
}

// The word being typed, with the # of a private member. The two joiners may appear inside identifiers.
const WORD_BEFORE = /#?[\p{ID_Continue}$\u200c\u200d]*$/u;
const SOURCE_NAME = /[^/]\.tsx?$/;
// TypeScript also reads names such as a.d.css.ts as declarations.
const DECLARATION_FILE = /\.d\.(?:.*\.)?ts$|\.d\.tsx$/i;
const GLOBALS = 'globals.d.ts';

// Parts beginning with `~` are kept for the folders of services that share a registry, so that no other path holds one.
const relativePath = (path: string) =>
  !path.includes('\\') && path.split('/').every((part) => !['', '.', '..'].includes(part) && !part.startsWith('~'));

// Far more than links in a layout lead through one another.
const MOST_LINKS_FOLLOWED = 40;

/** Checks the links. Says whether one covers a path, and where they lead from it: the path itself where none does. */
const follower = (links: ReadonlyMap<string, string>, caller: string) => {
  const refused = (from: string, why: string) => new Error(`${caller}: cannot take the link "${from}": ${why}`);
  /** The longest linked path that is the path or a folder above it. */
  const over = (path: string) => {
    for (let end = path.length; end > 0; end = path.lastIndexOf('/', end - 1)) {
      const from = path.slice(0, end);
      if (links.has(from)) return from;
    }
    return undefined;
  };
  /** `of` is the link whose target the path is, when a link is being checked. */
  const follow = (path: string, of?: string) => {
    let at = path;
    for (let followed = of === undefined ? 0 : 1; ; followed++) {
      const from = over(at);
      if (from === undefined) return at;
      if (from === of) throw refused(from, 'it leads back to itself');
      if (followed === MOST_LINKS_FOLLOWED) break;
      at = `${links.get(from)}${at.slice(from.length)}`;
    }
    if (of !== undefined) throw refused(of, 'it leads back to itself, or through too many others');
    return path;
  };
  for (const [from, to] of links) {
    if (!relativePath(from) || !relativePath(to)) throw refused(from, `"${from}" or "${to}" is not a relative path`);
    // Only under `node_modules` does TypeScript ask for the real path; elsewhere a file would be loaded twice.
    if (!from.split('/').includes('node_modules')) throw refused(from, 'it has no node_modules part');
  }
  const ends = [...links].map(([from, to]) => [from, follow(to, from)] as const);
  return { covers: (path: string) => over(path) !== undefined, follow: (path: string) => follow(path), ends, refused };
};

/** The package a module specifier names, or undefined for a path or a package's own `#` name. */
const packageOf = (specifier: string) => {
  if (specifier === '' || /^[./#]|^node:/.test(specifier)) return undefined;
  const parts = specifier.split('/');
  return parts.slice(0, specifier.startsWith('@') ? 2 : 1).join('/');
};

// A registry hands one parsed file to every service that asks for the same path at the same version, without comparing
// the text. So a service's own files go in a folder of its own, and files meant to be shared are versioned by text.
let services = 0;
// Held by registry, so that the texts go when the registry does.
const textVersions = new WeakMap<ts.DocumentRegistry, Map<string, string>>();
const versionOf = (registry: ts.DocumentRegistry, text: string) => {
  const known = textVersions.get(registry) ?? new Map<string, string>();
  textVersions.set(registry, known);
  let version = known.get(text);
  if (version === undefined) {
    version = `t${known.size}`;
    known.set(text, version);
  }
  return version;
};

// A line comment of its own whose caret points at the line above.
const QUERY = /^([ \t]*)\/\/[ \t]*\^\?/gm;
const COMMENT_LINE = /^[ \t]*\/\//;
const LONGEST_ANSWER = 200;
// Not one pattern over the whole text: whitespace without a newline would make it backtrack for seconds.
const oneLine = (text: string) =>
  text
    .split('\n')
    .map((line, i) => (i === 0 ? line.trimEnd() : line.trim()))
    .join(' ');
// Far longer than any name; searching the whole text before the position grows quadratically on long runs.
const LONGEST_WORD = 512;

export function createTypeService(options: TypeServiceOptions): FullTypeService {
  const { fileName = 'main.ts' } = options;
  const project = projectOf(options, 'createTypeService');
  try {
    // The service of a project's only file, which takes the project with it.
    return { ...project.file(fileName), dispose: () => project.dispose() };
  } catch (error) {
    project.dispose();
    throw error;
  }
}

export function createTypeProject(options: Omit<TypeServiceOptions, 'fileName'>): FullTypeProject {
  return projectOf(options, 'createTypeProject');
}

function projectOf(options: TypeServiceOptions, caller: string): FullTypeProject {
  const { ts: compiler, libs, globals, registry } = options;
  if (libs.size === 0) throw new Error(`${caller}: no library files; pass the result of collectLibs`);

  const own = registry ? `/~document${++services}` : '';
  const declarations = `${own}/${GLOBALS}`;
  // TypeScript treats names that differ only in case as one file on some systems.
  const reserved = new Set([GLOBALS, ...libs.keys()].map((name) => name.toLowerCase()));
  const links = new Map(options.links);
  const linked = follower(links, caller);
  for (const [from, end] of linked.ends) {
    if (reserved.has(end.toLowerCase())) throw linked.refused(from, 'it leads to where a library or the globals are');
  }
  /** The project's own files, by their name in lower case. */
  const opened = new Map<string, string>();
  const files = new Map<string, string>([...libs].map(([name, text]) => [`/${name}`, text]));
  if (globals !== undefined) files.set(declarations, globals);
  /** The version of each source file. Never reused: a name freed and taken again must not pass for the old text. */
  const versions = new Map<string, string>();
  let edits = 0;
  const write = (path: string, text: string) => {
    files.set(path, text);
    versions.set(path, String(++edits));
  };

  const module = options.compilerOptions?.module ?? compiler.ModuleKind.ESNext;
  // Where TypeScript allows it: only so does TypeScript 5 read a package's `package.json` for ES modules.
  const bundled =
    (module >= compiler.ModuleKind.ES2015 && module <= compiler.ModuleKind.ESNext) ||
    module === compiler.ModuleKind.Preserve;
  const settings: ts.CompilerOptions = {
    strict: true,
    target: compiler.ScriptTarget.ES2022,
    module,
    ...(bundled ? { moduleResolution: compiler.ModuleResolutionKind.Bundler } : {}),
    ...options.compilerOptions,
    // Every source is a module, so top-level await type-checks and names never clash with the libraries'.
    moduleDetection: compiler.ModuleDetectionKind.Force,
    // The libraries are the files passed in, all of them roots; nothing is looked up on disk.
    noLib: true,
    types: [],
    lib: undefined,
    noEmit: true,
    preserveSymlinks: false,
  };

  /** The text of each supplied file. One is not a root, unless a file of the project is at its path. */
  const supplied = new Map<string, string>();
  /** The paths of the project's own files. */
  const views = new Set<string>();
  /** Whether files have been added since the language service was made. */
  let added = false;
  /** Where links lead from one of this service's paths. */
  const target = (name: string) =>
    links.size > 0 && name.startsWith(`${own}/`) ? `${own}/${linked.follow(name.slice(own.length + 1))}` : name;
  /** Maps a real path to a file supplied under a link to it, which counts as being at the real path. */
  const standIns = new Map<string, string>();
  /** The path whose text answers for a path: its own where a file is there, even under a link. */
  const held = (name: string) => {
    if (files.has(name)) return name;
    const real = target(name);
    if (files.has(real)) return real;
    return standIns.get(real) ?? name;
  };
  const add = (path: string, text: string) => {
    const refused = (why: string) => new Error(`${caller}: cannot take a file at "${path}": ${why}`);
    if (!relativePath(path)) throw refused('it is not a relative path');
    if (reserved.has(path.toLowerCase())) throw refused('a library or the globals are there');
    const open = opened.get(path.toLowerCase());
    if (open !== undefined && open !== path) throw refused(`it differs only in case from "${open}"`);
    const full = `${own}/${path}`;
    const real = target(full);
    const behind = real.slice(own.length + 1);
    const twin = opened.get(behind.toLowerCase());
    if (twin !== undefined && twin !== behind) throw refused(`where it leads differs only in case from "${twin}"`);
    if (supplied.get(full) === text) return false;
    supplied.set(full, text);
    // Of several files supplied under links to one path, the last one supplied answers there.
    if (real !== full) standIns.set(real, full);
    // The project's file there stands in for it until disposed of.
    if (open !== undefined) return false;
    write(full, text);
    added = true;
    return true;
  };
  for (const [path, text] of options.files ?? []) add(path, text);

  const shared = new Map<string, string>(
    registry ? [...libs].map(([name, text]) => [`/${name}`, versionOf(registry, text)]) : [],
  );
  const host: ts.LanguageServiceHost = {
    getCompilationSettings: () => settings,
    getScriptFileNames: () => [...files.keys()].filter((name) => !supplied.has(name) || views.has(name)),
    getScriptVersion: (name) => versions.get(held(name)) ?? shared.get(name) ?? '0',
    getScriptSnapshot: (name) => {
      const text = files.get(held(name));
      return text === undefined ? undefined : compiler.ScriptSnapshot.fromString(text);
    },
    getCurrentDirectory: () => '/',
    useCaseSensitiveFileNames: () => true,
    getDefaultLibFileName: () => '/lib.d.ts',
    fileExists: (name) => files.has(held(name)),
    readFile: (name) => files.get(held(name)),
    // Gives each file and folder one name: TypeScript resolves what a file imports from where its real path is.
    realpath: target,
  };
  // A registry of its own where none is given, so that a service made anew parses nothing twice.
  const documents = registry ?? compiler.createDocumentRegistry(true);
  let current = compiler.createLanguageService(host, documents);
  added = false;
  // A language service remembers where each import led, or that it led nowhere. After files are added it is made anew,
  // once, by the next question; the new one takes the parsed files over before the old one lets them go.
  const service = () => {
    if (added) {
      added = false;
      const next = compiler.createLanguageService(host, documents);
      next.getProgram();
      current.dispose();
      current = next;
    }
    return current;
  };

  const severity = (category: ts.DiagnosticCategory): Diagnostic['severity'] => {
    if (category === compiler.DiagnosticCategory.Error) return 'error';
    return category === compiler.DiagnosticCategory.Warning ? 'warning' : 'info';
  };

  // TypeScript names a file in some messages; the service's own folder is no business of the reader's.
  const message = (text: string | ts.DiagnosticMessageChain) => {
    const flat = compiler.flattenDiagnosticMessageText(text, '\n');
    return own ? flat.replaceAll(`${own}/`, '/') : flat;
  };

  let ended = false;
  const preferences = (autoImport?: boolean): ts.UserPreferences =>
    autoImport ? { includeCompletionsForModuleExports: true } : {};

  const viewOf = (name: string): FullTypeService => {
    const main = `${own}/${name}`;
    let disposed = false;
    /** Whether this file, or its whole project, has been disposed of. */
    const gone = () => disposed || ended;
    views.add(main);
    write(main, supplied.get(held(main)) ?? '');
    const source = () => files.get(main) ?? '';
    // A disposed file answers nothing: its name may belong to another by now.
    const inside = (position: number) =>
      !gone() && Number.isInteger(position) && position >= 0 && position <= source().length;

    return {
      update(text) {
        if (!gone()) write(main, text);
      },

      diagnostics() {
        if (gone()) return [];
        const of = (name: string) => [
          ...service().getSyntacticDiagnostics(name),
          ...service().getSemanticDiagnostics(name),
        ];
        // A mistake in the globals would otherwise only show as odd results in the source.
        const inGlobals = (files.has(declarations) ? of(declarations) : []).map((item) => ({
          from: 0,
          to: 0,
          severity: severity(item.category),
          message: `globals: ${message(item.messageText)}`,
          code: item.code,
        }));
        const length = source().length;
        const inSource = [...service().getCompilerOptionsDiagnostics(), ...of(main)].map((item) => {
          // A problem with the options has no place in the source; it is shown at the start.
          const from = Math.min(item.start ?? 0, length);
          return {
            from,
            to: Math.min(from + (item.length ?? 0), length),
            severity: severity(item.category),
            message: message(item.messageText),
            code: item.code,
          };
        });
        return [...inGlobals, ...inSource];
      },

      completions(position, options) {
        if (!inside(position)) return { from: 0, to: 0, items: [] };
        const found = service().getCompletionsAtPosition(main, position, preferences(options?.autoImport));
        // Inside a string TypeScript gives the span to replace. For a name it says where it starts, which covers
        // escapes; the text after the position is kept. Otherwise the word before the position is replaced.
        const string = found?.entries.find((entry) => entry.replacementSpan)?.replacementSpan;
        const name = found?.optionalReplacementSpan;
        let from: number;
        let to = position;
        if (string && string.start <= position) {
          from = string.start;
          to = string.start + string.length;
        } else if (name && name.start <= position) {
          from = name.start;
        } else {
          const before = source().slice(Math.max(0, position - LONGEST_WORD), position);
          from = position - (WORD_BEFORE.exec(before)?.[0].length ?? 0);
        }
        return {
          from,
          to,
          items: (found?.entries ?? []).map(({ name, kind, sortText, source: from, data }) => ({
            label: name,
            kind,
            sortText,
            ...(from === undefined ? {} : { source: from }),
            ...(data === undefined ? {} : { data }),
          })),
        };
      },

      hover(position) {
        if (!inside(position)) return null;
        const info = service().getQuickInfoAtPosition(main, position);
        if (!info) return null;
        return {
          from: info.textSpan.start,
          to: info.textSpan.start + info.textSpan.length,
          text: compiler.displayPartsToString(info.displayParts),
          documentation: compiler.displayPartsToString(info.documentation),
        };
      },

      queries() {
        if (gone()) return [];
        const text = source();
        const lineEnd = (from: number) => {
          const newline = text.indexOf('\n', from);
          const end = newline === -1 ? text.length : newline;
          return text[end - 1] === '\r' ? end - 1 : end;
        };
        const found: Query[] = [];
        for (const match of text.matchAll(QUERY)) {
          const start = match.index;
          const slashes = start + (match[1] as string).length;
          const above = text.lastIndexOf('\n', start - 2) + 1;
          const column = match[0].length - 2;
          // Cheap rejections come first: finding the enclosing comment below reads a whole run of comments.
          if (above + column >= lineEnd(above)) continue;
          // A comment above has nothing to ask about; passing it by also keeps a long run of queries cheap, since
          // finding the enclosing comment reads the whole run. On the first line, "above" is the comment itself.
          if (COMMENT_LINE.test(text.slice(above, above + LONGEST_WORD))) continue;
          // Not a comment of its own where the same characters sit in a string, a template or a block comment.
          if (service().getSpanOfEnclosingComment(main, slashes + 2, false)?.start !== slashes) continue;
          const info = service().getQuickInfoAtPosition(main, above + column);
          if (!info) continue;
          const answer = oneLine(compiler.displayPartsToString(info.displayParts));
          found.push({
            at: lineEnd(slashes),
            text: answer.length > LONGEST_ANSWER ? `${answer.slice(0, LONGEST_ANSWER - 1)}…` : answer,
          });
        }
        return found;
      },

      details(position, { label, source: from, data }) {
        if (!inside(position)) return null;
        const found = service().getCompletionEntryDetails(
          main,
          position,
          label,
          compiler.getDefaultFormatCodeSettings(source().includes('\r\n') ? '\r\n' : '\n'),
          from,
          preferences(from !== undefined),
          data as ts.CompletionEntryData | undefined,
        );
        if (!found) return null;
        // Only what changes this file: nothing here may write to another.
        const edits = (from === undefined ? [] : (found.codeActions ?? []))
          .flatMap((action) => action.changes)
          .filter((change) => change.fileName === main)
          .flatMap((change) => change.textChanges)
          .map(({ span, newText }) => ({ from: span.start, to: span.start + span.length, insert: newText }));
        return {
          ...(edits.length > 0 ? { edits } : {}),
          signature: compiler.displayPartsToString(found.displayParts),
          documentation: compiler.displayPartsToString(found.documentation),
          tags: (found.tags ?? []).map(({ name, text }) => ({ name, text: compiler.displayPartsToString(text) })),
        };
      },

      signatureHelp(position) {
        if (!inside(position)) return null;
        // Without a reason for asking, TypeScript stops at the body of a function passed as an argument.
        const found = service().getSignatureHelpItems(main, position, undefined);
        if (!found || found.items.length === 0) return null;
        const written = (parts: ts.SymbolDisplayPart[]) => oneLine(compiler.displayPartsToString(parts));
        const drawn = found.items.map((item) => {
          let text = written(item.prefixDisplayParts);
          const parameters = item.parameters.map((parameter, i) => {
            if (i > 0) text += written(item.separatorDisplayParts) + ' ';
            const from = text.length;
            text += written(parameter.displayParts);
            return { from, to: text.length };
          });
          return { text: text + written(item.suffixDisplayParts), parameters, variadic: item.isVariadic };
        });
        const active = Math.min(Math.max(found.selectedItemIndex, 0), drawn.length - 1);
        const { parameters, variadic } = drawn[active] as (typeof drawn)[number];
        // Arguments past the last parameter belong to it when it takes any number.
        const parameter = parameters[found.argumentIndex] ?? (variadic ? parameters.at(-1) : undefined);
        return { signatures: drawn.map((signature) => signature.text), active, parameter: parameter ?? null };
      },

      addFile(path, text) {
        return !gone() && add(path, text);
      },

      imports() {
        if (gone()) return [];
        const found = compiler.preProcessFile(source(), true, true).importedFiles;
        return [...new Set(found.map(({ fileName }) => packageOf(fileName)).filter((name) => name !== undefined))];
      },

      definition(position) {
        if (!inside(position)) return [];
        return (service().getDefinitionAtPosition(main, position) ?? []).map(({ fileName: found, textSpan }) => ({
          // Without the leading slash, and without the service's own folder.
          file: found.slice(found.startsWith(`${own}/`) ? own.length + 1 : 1),
          here: found === main,
          from: textSpan.start,
          to: textSpan.start + textSpan.length,
        }));
      },

      dispose() {
        if (disposed) return;
        disposed = true;
        views.delete(main);
        opened.delete(name.toLowerCase());
        const under = supplied.get(main);
        if (under !== undefined) return write(main, under);
        files.delete(main);
        versions.delete(main);
      },
    };
  };

  return {
    file(name) {
      if (ended) throw new Error(`${caller}: the project was disposed`);
      const lower = name.toLowerCase();
      const base = name.slice(name.lastIndexOf('/') + 1);
      if (!relativePath(name) || !SOURCE_NAME.test(name) || DECLARATION_FILE.test(base)) {
        throw new Error(
          `${caller}: fileName "${name}" must be a relative .ts or .tsx path with no part beginning with ~, not a declaration file's`,
        );
      }
      // `globals.ts` would be read for `./globals` in place of the globals.
      if (reserved.has(lower) || lower === 'globals.ts' || opened.has(lower)) {
        throw new Error(`${caller}: fileName "${name}" is taken`);
      }
      if (linked.covers(name)) throw new Error(`${caller}: fileName "${name}" is under a link`);
      const full = `${own}/${name}`;
      const lowered = full.toLowerCase();
      const twin = [...supplied.keys(), ...standIns.keys()].find(
        (path) => path !== full && path.toLowerCase() === lowered,
      );
      if (twin !== undefined) {
        throw new Error(`${caller}: fileName "${name}" differs only in case from "${twin.slice(own.length + 1)}"`);
      }
      opened.set(lower, name);
      return viewOf(name);
    },
    addFile(path, text) {
      return !ended && add(path, text);
    },
    dispose() {
      if (ended) return;
      ended = true;
      current.dispose();
    },
  };
}
