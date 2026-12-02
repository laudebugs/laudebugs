import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  type Constructable,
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

  it('filterKeys keeps the key names that match', () => {
    expect(filterKeys({ aOne: /x/, aTwo: /y/, b: /z/ }, /^a/)).toEqual(['aOne', 'aTwo']);
  });

  it('getConstructorParams names the parameters of a class', () => {
    expect(getConstructorParams(Point)).toEqual(['x', 'y']);
  });
});

// Vitest does not check these assertions; `pnpm typecheck` does, and CI runs it.
describe('types', () => {
  it('ValueOf is the union of the values', () => {
    expectTypeOf<ValueOf<{ a: 1; b: 'two' }>>().toEqualTypeOf<1 | 'two'>();
  });

  it('FilteredType picks the keys whose values match', () => {
    expectTypeOf<FilteredType<{ a: string; b: number }, string>>().toEqualTypeOf<'a'>();
  });

  it('Constructable accepts a class', () => {
    expectTypeOf(Point).toExtend<Constructable<Point>>();
  });
});
