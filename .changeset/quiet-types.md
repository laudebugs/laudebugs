---
'@laudebugs/types': minor
---

The utilities now do what their names say. `DeepPartial` makes keys optional at every depth; it returned `T` unchanged in shape before, so code that relied on keys staying required will need `T` there instead. `filterKeys` returns the object's key names as its type, and no longer takes a second type argument. `getEnumValues` no longer returns the names of numeric members. `getConstructorParams` reads the constructor even when something with parentheses comes before it.
