import type { Constructable } from './constructable';

const OPENING = '([{';
const CLOSING = ')]}';
// Escapes outside strings (in a regular expression, say), comments and string literals, in the order they start.
const NOT_CODE = /\\.|\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\[\s\S]|[^`\\])*`/g;
// A method named constructor, not a call such as this.constructor() or a static method of that name.
const CONSTRUCTOR = /(?<![.\w$#])(?<!static\s+)constructor\s*\(/y;

/**
 * Two copies of the source, the same length as it: `text` with comments blanked, and `code` with the insides of
 * strings blanked too, so that brackets and commas can be counted.
 */
function blank(source: string) {
  let text = source;
  let code = source;
  const put = (into: string, at: number, value: string) => into.slice(0, at) + value + into.slice(at + value.length);
  for (const match of source.matchAll(NOT_CODE)) {
    const [found] = match;
    // Matching an escape keeps `\/\/` from reading as a comment, and an escaped bracket from being counted.
    if (found.startsWith('\\')) {
      code = put(code, match.index, '__');
      continue;
    }
    const spaces = ' '.repeat(found.length);
    if (found.startsWith('/')) {
      text = put(text, match.index, spaces);
      code = put(code, match.index, spaces);
    } else {
      code = put(code, match.index, found[0] + '_'.repeat(found.length - 2) + found[0]);
    }
  }
  return { text, code };
}

/** Where the parameter list of the class's own constructor begins, just after its parenthesis. */
function constructorStart(code: string) {
  let depth = 0;
  let inBody = false;
  for (let i = 0; i < code.length; i++) {
    const character = code[i] as string;
    // The class body is the first brace outside any bracket; a brace in `extends mix({})` is inside one.
    if (!inBody && depth === 0 && character === '{') inBody = true;
    if (inBody && depth === 1) {
      CONSTRUCTOR.lastIndex = i;
      if (CONSTRUCTOR.test(code)) return CONSTRUCTOR.lastIndex;
    }
    if (OPENING.includes(character)) depth++;
    else if (CLOSING.includes(character)) depth--;
    if (inBody && depth === 0) break;
  }
  return undefined;
}

/** The list from `start` to the parenthesis that closes it, split at its own commas. */
function parameters(text: string, code: string, start: number) {
  const found: string[] = [];
  let depth = 0;
  let from = start;
  for (let i = start; i < code.length; i++) {
    const character = code[i] as string;
    if (OPENING.includes(character)) depth++;
    else if (CLOSING.includes(character)) {
      if (depth === 0) return [...found, text.slice(from, i)];
      depth--;
    } else if (character === ',' && depth === 0) {
      found.push(text.slice(from, i));
      from = i + 1;
    }
  }
  return found;
}

/**
 * The parameters of a class's own constructor, read from the source text of the running code: a default value is
 * included, types are gone, and minified code gives minified names. Empty if the class declares no constructor.
 * Comments are removed. A regular expression literal holding quotes, backticks, brackets or `/*`, or a template
 * literal nested in another, can still mislead it.
 */
export function getConstructorParams<T>(target: Constructable<T>) {
  const { text, code } = blank(target.toString());
  const opening = code.indexOf('(') + 1;
  const start = code.startsWith('class') ? constructorStart(code) : opening || undefined;
  if (start === undefined) return [];
  return parameters(text, code, start)
    .map((parameter) => parameter.trim())
    .filter(Boolean);
}
