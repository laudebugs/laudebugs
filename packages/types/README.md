# TypeScript type utilities

## Installation

```sh
npm i @laudebugs/types
```

Version 0.2.1 on npm was published without its code. The default (`latest`) version, 0.1.0, has no `getEnumValues`; for that, install `@laudebugs/types@0.2.0`.

## Utility types

| Type                 | What it is                                                                           |
| -------------------- | ------------------------------------------------------------------------------------ |
| `Constructable<T>`   | A class or constructor that builds a `T`                                             |
| `DeepPartial<T>`     | Meant to make every nested key optional. At present it returns the same shape as `T` |
| `FilteredType<T, C>` | The keys of `T` whose values extend `C`                                              |
| `ValueOf<T>`         | The union of the values of `T`                                                       |

## Helpers

| Function                      | What it returns                                                                                                                                            |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `getEnumValues(enum)`         | The values of a string enum. For a numeric enum it also returns the names                                                                                  |
| `filterKeys(object, pattern)` | The keys of the object that match the regular expression. Its declared return type is wrong for most objects                                               |
| `getConstructorParams(class)` | The names inside the first parentheses of the class's source text. That is the constructor's parameters only when nothing with parentheses comes before it |
