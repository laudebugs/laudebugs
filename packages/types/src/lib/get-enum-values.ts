/**
 * Get an array of enum values
 *
 * A numeric member of a TypeScript enum is also stored the other way round, from its value to its name. Those
 * entries are left out.
 *
 * @param enumObject An enum object
 * @example
 * enum MyEnum {
 * 	First = 'First',
 * 	Second = 2,
 * }
 *
 * const values = getEnumValues(MyEnum)
 * // values = ['First', 2]
 * @returns An array of enum values
 */
export const getEnumValues = <E extends Record<string, any>>(enumObject: E): E[keyof E][] => {
  const record: Record<string, unknown> = enumObject;
  const mapsBack = (key: string) => {
    const name = record[key];
    // Object.is, so that a member whose value is NaN is recognised too.
    return typeof name === 'string' && Object.is(record[name], Number(key));
  };
  return Object.keys(record)
    .filter((key) => !mapsBack(key))
    .map((key) => record[key] as E[keyof E]);
};
