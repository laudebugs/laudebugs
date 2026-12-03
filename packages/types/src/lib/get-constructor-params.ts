import type { Constructable } from './constructable';

const OPENING = '([{';
const CLOSING = ')]}';
// A constructor declaration, not a call such as this.constructor().
const DECLARATION = /(?<![.\w$])constructor\s*\(/;

/** The text from `start` to the parenthesis that closes the one just before it, split at its top-level commas. */
function parameters(source: string, start: number) {
  const found: string[] = [];
  let depth = 0;
  let from = start;
  for (let i = start; i < source.length; i++) {
    const character = source[i] as string;
    if (OPENING.includes(character)) depth++;
    else if (CLOSING.includes(character)) {
      if (depth === 0) return [...found, source.slice(from, i)];
      depth--;
    } else if (character === ',' && depth === 0) {
      found.push(source.slice(from, i));
      from = i + 1;
    }
  }
  return found;
}

/**
 * The parameters of a class's own constructor, as written in its source text, so a default value is included and
 * minified code gives minified names. Empty if the class declares no constructor. Brackets inside strings or
 * comments in the parameter list can mislead it.
 */
export function getConstructorParams<T>(target: Constructable<T>) {
  const source = target.toString();
  const match = (source.startsWith('class') ? DECLARATION : /\(/).exec(source);
  if (!match) return [];
  return parameters(source, match.index + match[0].length)
    .map((parameter) => parameter.trim())
    .filter(Boolean);
}
