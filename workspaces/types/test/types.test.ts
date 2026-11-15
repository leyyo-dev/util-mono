import { describe, expectTypeOf, test } from 'vitest';
import type {
  AtMostOne,
  CamelToConst,
  CamelToSnake,
  ConstToCamel,
  ExactlyOne,
  JsonValue,
  KeysNotOfType,
  KeysOfType,
  Mutable,
  OmitByType,
  OneOrMore,
  PickByType,
  ReplaceType,
  SnakeToCamel,
  StrKey,
  ValueOf,
  ValueOrCallback,
  Xor,
} from '@leyyo/util-types';

interface User {
  readonly id: number;
  name: string;
  nick?: string;
  createdAt: Date;
  [Symbol.iterator]?: () => Iterator<string>;
}

// An object without properties, for the checks that refuse or take none.
const empty = {};

// Each test holds only type checks; `npm run x:type` fails when one does not hold.
describe('[1.1] object types', () => {
  test('[1.1.1] Mutable, OneOrMore, ValueOf, StrKey', () => {
    expectTypeOf<Mutable<{ readonly a: 1 }>>().toEqualTypeOf<{ a: 1 }>();
    expectTypeOf<'a'>().toExtend<OneOrMore<'a' | 'b'>>();
    expectTypeOf<readonly ('a' | 'b')[]>().toExtend<OneOrMore<'a' | 'b'>>();
    expectTypeOf<ValueOf<{ a: 1; b: 'x' }>>().toEqualTypeOf<1 | 'x'>();
    expectTypeOf<StrKey<User>>().toEqualTypeOf<'id' | 'name' | 'nick' | 'createdAt'>();
  });

  test('[1.1.2] keys and properties by type', () => {
    expectTypeOf<KeysOfType<User, string>>().toEqualTypeOf<'name' | 'nick'>();
    expectTypeOf<KeysNotOfType<User, string | symbol>>().toEqualTypeOf<
      'id' | 'createdAt' | typeof Symbol.iterator
    >();
    expectTypeOf<PickByType<User, number>>().toEqualTypeOf<{ readonly id: number }>();
    expectTypeOf<OmitByType<{ a: string; b: number }, string>>().toEqualTypeOf<{ b: number }>();
    expectTypeOf<PickByType<User, string>>().toEqualTypeOf<{ name: string; nick?: string }>();
  });

  test('[1.1.3] ReplaceType', () => {
    expectTypeOf<ReplaceType<{ at: Date; n: number }, Date, string>>().toEqualTypeOf<{
      at: string;
      n: number;
    }>();
  });
});

describe('[1.2] choices', () => {
  interface ById {
    id: number;
  }
  interface BySlug {
    slug: string;
  }

  test('[1.2.1] Xor takes the properties of one side only', () => {
    expectTypeOf<{ id: 1 }>().toExtend<Xor<ById, BySlug>>();
    expectTypeOf<{ slug: 'a' }>().toExtend<Xor<ById, BySlug>>();
    expectTypeOf<{ id: 1; slug: 'a' }>().not.toExtend<Xor<ById, BySlug>>();
    expectTypeOf(empty).not.toExtend<Xor<ById, BySlug>>();
    expectTypeOf<{ id: 1; x: true }>().toExtend<Xor<ById & { x: boolean }, ById & { y: 1 }>>();
  });

  test('[1.2.2] ExactlyOne takes one property, never none or two', () => {
    type Key = ExactlyOne<{ id: number; slug: string; code?: string }>;
    expectTypeOf<{ id: 1 }>().toExtend<Key>();
    expectTypeOf<{ code: 'c' }>().toExtend<Key>();
    expectTypeOf(empty).not.toExtend<Key>();
    expectTypeOf<{ id: 1; slug: 'a' }>().not.toExtend<Key>();
    expectTypeOf<{ id: 1; slug: undefined }>().not.toExtend<Key>();
    expectTypeOf<{ id: undefined }>().not.toExtend<Key>();
  });

  test('[1.2.3] AtMostOne takes one property or none, never two', () => {
    type Key = AtMostOne<{ id: number; slug: string }>;
    expectTypeOf(empty).toExtend<Key>();
    expectTypeOf<{ slug: 'a' }>().toExtend<Key>();
    expectTypeOf<{ id: 1; slug: 'a' }>().not.toExtend<Key>();
  });
});

describe('[1.3] JSON', () => {
  test('[1.3.1] JsonValue takes JSON and refuses what JSON cannot hold', () => {
    expectTypeOf<{ a: [1, 'x', null, { b: true }] }>().toExtend<JsonValue>();
    expectTypeOf<{ at: Date }>().not.toExtend<JsonValue>();
    expectTypeOf<{ f: () => void }>().not.toExtend<JsonValue>();
    expectTypeOf<bigint>().not.toExtend<JsonValue>();
  });
});

describe('[1.4] key cases', () => {
  test('[1.4.1] camelCase to snake_case and CONST_CASE, runs of capitals as one word', () => {
    interface Keys {
      userId: 1;
      userID: 2;
      htmlParser: 3;
      HTMLParser: 4;
      name: 5;
      v2Key: 6;
    }
    expectTypeOf<CamelToSnake<Keys>>().toEqualTypeOf<{
      user_id: 1 | 2;
      html_parser: 3 | 4;
      name: 5;
      v2_key: 6;
    }>();
    expectTypeOf<CamelToConst<{ dbPoolSize: 1; url: 2 }>>().toEqualTypeOf<{
      DB_POOL_SIZE: 1;
      URL: 2;
    }>();
  });

  test('[1.4.2] snake_case and CONST_CASE to camelCase', () => {
    expectTypeOf<SnakeToCamel<{ user_id: 1; name: 2 }>>().toEqualTypeOf<{ userId: 1; name: 2 }>();
    expectTypeOf<ConstToCamel<{ DB_POOL_SIZE: 1 }>>().toEqualTypeOf<{ dbPoolSize: 1 }>();
  });
});

describe('[1.5] lazy values', () => {
  test('[1.5.1] a value or a function that gives it', () => {
    expectTypeOf<number>().toExtend<ValueOrCallback<number>>();
    expectTypeOf<() => number>().toExtend<ValueOrCallback<number>>();
    expectTypeOf<() => Promise<number>>().toExtend<ValueOrCallback<number>>();
    expectTypeOf<(id: string) => number>().not.toExtend<ValueOrCallback<number>>();
    expectTypeOf<() => string>().not.toExtend<ValueOrCallback<number>>();
  });
});
