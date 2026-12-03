# TypeScript type utilities

## Installation

```sh
npm i @laudebugs/types
```

Version 0.2.1 on npm was published without its code; use 0.3.0 or later.

## Utility types

| Type                 | What it is                                                                                                                                                 |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Constructable<T>`   | A class or constructor that builds a `T`                                                                                                                   |
| `DeepPartial<T>`     | `T` with every key optional, at every depth, array elements included. Primitives, functions and built-in objects such as `Date` and `Map` stay as they are |
| `FilteredType<T, C>` | The keys of `T` whose values extend `C`                                                                                                                    |
| `ValueOf<T>`         | The union of the values of `T`                                                                                                                             |

## Helpers

| Function                      | What it returns                                                                                                                                                                                                                                                                                                  |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `getEnumValues(enum)`         | The values of an enum, numeric, string or mixed                                                                                                                                                                                                                                                                  |
| `filterKeys(object, pattern)` | The names of the object's keys that match the regular expression                                                                                                                                                                                                                                                 |
| `getConstructorParams(class)` | The parameters of the class's own constructor, read from the running code: defaults included, types gone, minified names if minified. Comments are removed; empty if it declares none. A regular expression holding quotes, backticks, brackets or `/*`, or a template literal nested in another, can mislead it |
