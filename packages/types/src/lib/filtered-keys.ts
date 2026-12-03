// Object.keys gives numeric keys as strings, and a union may hold any of its members' keys.
type KeyName<T> = T extends unknown ? `${Extract<keyof T, string | number>}` : never;

/** The names of the object's own keys that match the pattern. */
export function filterKeys<T extends Record<string, any>>(source: T, regExp: RegExp): KeyName<T>[] {
  // search, unlike test, ignores and keeps the position a global pattern remembers between calls.
  return Object.keys(source).filter((key) => key.search(regExp) !== -1) as KeyName<T>[];
}
