const REFERENCE = /\/\/\/\s*<reference\s+lib="([^"]+)"\s*\/>/g;

/**
 * Gathers TypeScript's library files for names such as `es2022` or `dom`, following their `<reference lib>`
 * directives. `read` returns the text of a file such as `lib.es5.d.ts`, from wherever the application keeps them.
 */
export function collectLibs(names: readonly string[], read: (fileName: string) => string | undefined) {
  const libs = new Map<string, string>();
  const add = (name: string) => {
    const fileName = `lib.${name.toLowerCase()}.d.ts`;
    if (libs.has(fileName)) return;
    const text = read(fileName);
    if (text === undefined) throw new Error(`collectLibs: ${fileName} was not found`);
    libs.set(fileName, text);
    for (const match of text.matchAll(REFERENCE)) add(match[1] as string);
  };
  for (const name of names) add(name);
  return libs;
}
