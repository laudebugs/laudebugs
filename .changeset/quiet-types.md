---
'@laudebugs/types': minor
---

The utilities now do what their names say. Each of these can change what compiles or what you get back:

- `DeepPartial<T>` makes keys and array elements optional at every depth; before, nothing became optional. Use `T` where keys must be required. Primitives, functions and built-in objects such as `Date` and `Map` are kept whole.
- `filterKeys` is typed as returning the object's key names, numeric ones as strings, and no longer takes a second type argument. A global or sticky pattern no longer skips keys.
- `getEnumValues` no longer returns the names of numeric members.
- `getConstructorParams` reads the class's own constructor, keeps a default value containing commas in one piece, removes comments, and returns an empty list for a class that declares none.
