import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  type Constructable,
  type DeepPartial,
  type FilteredType,
  filterKeys,
  getConstructorParams,
  getEnumValues,
  type ValueOf,
} from '../src';

enum Colour {
  Red = 'red',
  Green = 'green',
}

class Point {
  constructor(
    readonly x: number,
    readonly y: number,
  ) {}
}

describe('helpers', () => {
  it('getEnumValues returns the values of a string enum', () => {
    expect(getEnumValues(Colour)).toEqual(['red', 'green']);
  });

  it('getEnumValues returns only the numbers of a numeric enum, and both kinds of a mixed one', () => {
    enum Size {
      Small,
      Large = 10,
      Below = -1,
    }
    enum Mixed {
      No = 0,
      Yes = 'yes',
    }
    expect(getEnumValues(Size)).toEqual([0, 10, -1]);
    expect(getEnumValues(Mixed)).toEqual([0, 'yes']);
  });

  it('getEnumValues keeps numeric keys that are not an enum mapping back', () => {
    expect(getEnumValues({ 1: 'one', 2: 'two' })).toEqual(['one', 'two']);
  });

  it('filterKeys keeps the key names that match', () => {
    expect(filterKeys({ aOne: /x/, aTwo: /y/, b: /z/ }, /^a/)).toEqual(['aOne', 'aTwo']);
  });

  it('getConstructorParams names the parameters of a class', () => {
    expect(getConstructorParams(Point)).toEqual(['x', 'y']);
  });

  it('getConstructorParams reads the constructor, whatever comes before it', () => {
    class Late {
      size = Math.max(1, 2);
      describe(prefix: string) {
        return prefix;
      }
      constructor(readonly name: string) {}
    }
    expect(getConstructorParams(Late)).toEqual(['name']);
  });

  it('getConstructorParams keeps a default value with commas and brackets together', () => {
    class Defaults {
      constructor(
        readonly range = Math.max(1, 2),
        readonly list = [3, 4],
      ) {}
    }
    expect(getConstructorParams(Defaults)).toHaveLength(2);
  });

  it('getConstructorParams is empty for a class without its own constructor or without parameters', () => {
    class Bare {
      run(a: number) {
        return a;
      }
    }
    class Empty {
      constructor() {}
    }
    expect(getConstructorParams(Bare)).toEqual([]);
    expect(getConstructorParams(Empty)).toEqual([]);
  });
});

// Vitest does not check these assertions; `pnpm typecheck` does, and CI runs it.
describe('types', () => {
  it('ValueOf is the union of the values', () => {
    expectTypeOf<ValueOf<{ a: 1; b: 'two' }>>().toEqualTypeOf<1 | 'two'>();
  });

  it('DeepPartial makes every nested key optional and leaves functions callable', () => {
    type Source = { a: { b: number; run: () => string }; list: { c: number }[] };
    const empty: DeepPartial<Source> = {};
    const nested: DeepPartial<Source> = { a: {}, list: [{}] };
    expectTypeOf<NonNullable<NonNullable<DeepPartial<Source>['a']>['run']>>().toEqualTypeOf<() => string>();
    void empty;
    void nested;
  });

  it('filterKeys returns key names of the object', () => {
    expectTypeOf(filterKeys({ one: 'x', two: 2 }, /^o/)).toEqualTypeOf<('one' | 'two')[]>();
  });

  it('FilteredType picks the keys whose values match', () => {
    expectTypeOf<FilteredType<{ a: string; b: number }, string>>().toEqualTypeOf<'a'>();
  });

  it('Constructable accepts a class', () => {
    expectTypeOf(Point).toExtend<Constructable<Point>>();
  });
});
