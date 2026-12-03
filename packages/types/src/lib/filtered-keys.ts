/** The names of the object's own keys that match the pattern. */
export function filterKeys<T extends Record<string, any>>(source: T, regExp: RegExp): (keyof T & string)[] {
  // search, unlike test, ignores and keeps the position a global pattern remembers between calls.
  return Object.keys(source).filter((key) => key.search(regExp) !== -1) as (keyof T & string)[];
}
