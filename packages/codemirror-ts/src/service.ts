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
}

export interface Completions {
  /** Where the text a chosen entry replaces begins; it ends at the position asked about. */
  from: number;
  items: Completion[];
}

export interface Hover {
  from: number;
  to: number;
  /** The signature, such as `const total: number`. */
  text: string;
  documentation: string;
}

export interface TypeServiceOptions {
  /** The TypeScript module, so the application chooses the version and how it is loaded. */
  ts: typeof ts;
  /** Library files by name, as `collectLibs` returns them. */
  libs: ReadonlyMap<string, string>;
  /** Extra declarations the code may rely on, such as a `console` when no DOM library is loaded. */
  globals?: string;
  /** Added to the defaults: strict, ES2022 and ES modules. */
  compilerOptions?: ts.CompilerOptions;
  /** Ends in `.ts` or `.tsx`. */
  fileName?: string;
}

/** Answers about one source file. Every result is plain data, so it can cross a `postMessage`. */
export interface TypeService {
  update(source: string): void;
  diagnostics(): Diagnostic[];
  completions(position: number): Completions;
  hover(position: number): Hover | null;
  dispose(): void;
}

// The word being typed, with the # of a private member. The two joiners may appear inside identifiers.
const WORD_BEFORE = /#?[\p{ID_Continue}$\u200c\u200d]*$/u;
const FILE_NAME = /^[^/\\]+\.tsx?$/;
const GLOBALS = '/globals.d.ts';

export function createTypeService(options: TypeServiceOptions): TypeService {
  const { ts: compiler, libs, globals, fileName = 'main.ts' } = options;
  if (libs.size === 0) throw new Error('createTypeService: no library files; pass the result of collectLibs');

  const main = `/${fileName}`;
  if (!FILE_NAME.test(fileName) || main === GLOBALS || libs.has(fileName)) {
    throw new Error(`createTypeService: fileName "${fileName}" must be a bare .ts or .tsx name of its own`);
  }
  const files = new Map<string, string>([...libs].map(([name, text]) => [`/${name}`, text]));
  if (globals !== undefined) files.set(GLOBALS, globals);
  files.set(main, '');
  let version = 0;

  const settings: ts.CompilerOptions = {
    strict: true,
    target: compiler.ScriptTarget.ES2022,
    module: compiler.ModuleKind.ESNext,
    ...options.compilerOptions,
    // Every source is a module, so top-level await type-checks and names never clash with the libraries'.
    moduleDetection: compiler.ModuleDetectionKind.Force,
    // The libraries are the files passed in, all of them roots; nothing is looked up on disk.
    noLib: true,
    types: [],
    lib: undefined,
    noEmit: true,
  };

  const service = compiler.createLanguageService({
    getCompilationSettings: () => settings,
    getScriptFileNames: () => [...files.keys()],
    getScriptVersion: (name) => (name === main ? String(version) : '0'),
    getScriptSnapshot: (name) => {
      const text = files.get(name);
      return text === undefined ? undefined : compiler.ScriptSnapshot.fromString(text);
    },
    getCurrentDirectory: () => '/',
    getDefaultLibFileName: () => '/lib.d.ts',
    fileExists: (name) => files.has(name),
    readFile: (name) => files.get(name),
  });

  const source = () => files.get(main) as string;
  const inside = (position: number) => Number.isInteger(position) && position >= 0 && position <= source().length;
  const severity = (category: ts.DiagnosticCategory): Diagnostic['severity'] => {
    if (category === compiler.DiagnosticCategory.Error) return 'error';
    return category === compiler.DiagnosticCategory.Warning ? 'warning' : 'info';
  };

  return {
    update(text) {
      files.set(main, text);
      version++;
    },

    diagnostics() {
      const of = (name: string) => [...service.getSyntacticDiagnostics(name), ...service.getSemanticDiagnostics(name)];
      // A mistake in the globals would otherwise only show as odd results in the source.
      const inGlobals = (files.has(GLOBALS) ? of(GLOBALS) : []).map((item) => ({
        from: 0,
        to: 0,
        severity: severity(item.category),
        message: `globals: ${compiler.flattenDiagnosticMessageText(item.messageText, '\n')}`,
        code: item.code,
      }));
      const length = source().length;
      const inSource = [...service.getCompilerOptionsDiagnostics(), ...of(main)].map((item) => {
        // A problem with the options has no place in the source; it is shown at the start.
        const from = Math.min(item.start ?? 0, length);
        return {
          from,
          to: Math.min(from + (item.length ?? 0), length),
          severity: severity(item.category),
          message: compiler.flattenDiagnosticMessageText(item.messageText, '\n'),
          code: item.code,
        };
      });
      return [...inGlobals, ...inSource];
    },

    completions(position) {
      if (!inside(position)) return { from: 0, items: [] };
      const found = service.getCompletionsAtPosition(main, position, {});
      // Inside a string TypeScript says what to replace; elsewhere it is the word before the position.
      const span = found?.entries.find((entry) => entry.replacementSpan)?.replacementSpan;
      const word = WORD_BEFORE.exec(source().slice(0, position))?.[0].length ?? 0;
      const from = span && span.start <= position ? span.start : position - word;
      return {
        from,
        items: (found?.entries ?? []).map(({ name, kind, sortText }) => ({ label: name, kind, sortText })),
      };
    },

    hover(position) {
      if (!inside(position)) return null;
      const info = service.getQuickInfoAtPosition(main, position);
      if (!info) return null;
      return {
        from: info.textSpan.start,
        to: info.textSpan.start + info.textSpan.length,
        text: compiler.displayPartsToString(info.displayParts),
        documentation: compiler.displayPartsToString(info.documentation),
      };
    },

    dispose() {
      service.dispose();
    },
  };
}
