import { inspect } from 'node:util';
import { describe, expect, it } from 'vitest';
import { DeveloperError } from '@leyyo/core';
import { cloak, CloakKindItems, type CloakCodec } from '@leyyo/util-cloak';

const IDS = [0, 99, 567, 1209, 45678];

/** The developer error `fn` throws. */
const errorOf = (fn: () => unknown): DeveloperError | undefined => {
  try {
    fn();
  } catch (e) {
    return e instanceof DeveloperError ? e : undefined;
  }
  return undefined;
};

/** The key of the developer error `fn` throws. */
const keyOf = (fn: () => unknown): string | undefined => {
  try {
    fn();
  } catch (e) {
    return e instanceof DeveloperError ? e.code : 'not-a-developer-error';
  }
  return undefined;
};

const encodeAll = (codec: CloakCodec): string[] => IDS.map((id) => codec.encode(id));

describe('[1.1] the masked ids of the legacy mask-id', () => {
  it('[1.1.1] integer, with and without padding', () => {
    expect(encodeAll(cloak.integer('5026417839', { minLength: 10 }))).toEqual([
      '5067510371',
      '9904369746',
      '8404369746',
      '9543286538',
      '3742510371',
    ]);
    expect(encodeAll(cloak.integer('2135964870'))).toEqual(['2', '00', '891', '0297', '74932']);
  });

  it('[1.1.2] hex, lower, letter and base62', () => {
    expect(encodeAll(cloak.hex('8cb01fea364d9752'))).toEqual(['8', '04', 'ad2', '6fd', '5f6a']);
    expect(encodeAll(cloak.lower('rcmjagsipdbuhonvqxzywletfk', { minLength: 10 }))).toEqual([
      'rcjsbvlmby',
      'lkcapoyrpx',
      'lxyerguzrd',
      'opunztjbzc',
      'eumiuqejuw',
    ]);
    expect(encodeAll(cloak.letter('tbFIXNsfmcEMaHkAnvhBURzTerpKyYVQGJoOiSxqwuLdlWZPDCgj'))).toEqual(
      ['t', 'PC', 'Ps', 'HS', 'zvO'],
    );
    expect(
      encodeAll(
        cloak.base62('FrEJBMHLo90QGuzv7RsCYf2qSWkOex4yw8Uita1PhgX3K6d5ZDIVcpAlmTnjNb', {
          minLength: 10,
        }),
      ),
    ).toEqual(['FrJH0vfet6', 'aPgKZpjBGf', '9CfSe8PdAr', 'yVpmNJ97S8', 'dPcljEovqw']);
  });

  it('[1.1.3] uuid, with and without hyphens', () => {
    expect(encodeAll(cloak.uuid('1f389dc46705a2eb')).slice(0, 2)).toEqual([
      '00000000-0000-0000-0000-000000000000',
      '80ab86ed-2c15-493f-f394-51c2de68ba07',
    ]);
    expect(encodeAll(cloak.uuid('d7b9c45a8e612f30', { hasHyphens: false })).slice(0, 2)).toEqual([
      '00000000000000000000000000000000',
      '96209834f5d1acb77bca1d5f4389026e',
    ]);
  });
});

describe('[1.2] round trips', () => {
  it('[1.2.1] every kind decodes what it encodes', () => {
    for (const kind of CloakKindItems) {
      const codec =
        kind === 'custom'
          ? cloak.custom(cloak.random('custom', 7), { minLength: 4 })
          : kind === 'uuid'
            ? cloak.uuid(cloak.random(kind))
            : cloak[kind](cloak.random(kind), { minLength: 3 });
      for (let id = 0; id < 2000; id += 7) {
        const text = codec.encode(id);
        expect(codec.decode(text), `${kind} ${String(id)}`).toBe(id);
      }
      expect(codec.decode(codec.encode(Number.MAX_SAFE_INTEGER))).toBe(Number.MAX_SAFE_INTEGER);
    }
  });

  it('[1.2.2] id 0 has a masked form also without padding', () => {
    const codec = cloak.integer('2135964870');
    expect(codec.encode(0)).toBe('2');
    expect(codec.decode('2')).toBe(0);
  });

  it('[1.2.3] the codec tells its kind, base and minimum length, never its pattern', () => {
    const codec = cloak.lower('rcmjagsipdbuhonvqxzywletfk', { minLength: 6 });
    expect(codec.kind).toBe('lower');
    expect(codec.base).toBe(26);
    expect(codec.minLength).toBe(6);
    expect(JSON.parse(JSON.stringify(codec))).toEqual({ kind: 'lower', base: 26, minLength: 6 });
    expect(inspect(codec)).not.toContain('rcmjagsipdbuhonvqxzywletfk');
    expect(JSON.stringify(cloak.uuid('1f389dc46705a2eb'))).not.toContain('1f389dc46705a2eb');
    expect(cloak.uuid('1f389dc46705a2eb').minLength).toBe(32);
  });
});

describe('[1.3] refused texts', () => {
  const codec = cloak.integer('2135964870', { minLength: 4 });

  it('[1.3.1] unknown characters, empty and too long texts', () => {
    expect(codec.decode('12a4')).toBeUndefined();
    expect(codec.decode('')).toBeUndefined();
    expect(codec.decode('1'.repeat(65))).toBeUndefined();
    expect(codec.decode(42 as unknown as string)).toBeUndefined();
  });

  it('[1.3.2] another spelling of the same id', () => {
    const text = codec.encode(567);
    const padded = cloak.integer('2135964870', { minLength: 6 }).encode(567);
    expect(padded.startsWith(text.slice(0, 3))).toBe(true);
    expect(codec.decode(padded)).toBeUndefined();
    expect(codec.decode(` ${text}`)).toBeUndefined();
  });

  it('[1.3.3] uuids with misplaced or missing hyphens', () => {
    const uuid = cloak.uuid('1f389dc46705a2eb');
    const text = uuid.encode(99);
    expect(uuid.decode(text)).toBe(99);
    expect(uuid.decode(text.replaceAll('-', ''))).toBeUndefined();
    expect(uuid.decode(`${text.slice(0, 9)}-${text.slice(9)}`)).toBeUndefined();
    expect(uuid.decode(text.slice(0, 20))).toBeUndefined();
    expect(cloak.uuid('d7b9c45a8e612f30', { hasHyphens: false }).decode(text)).toBeUndefined();
  });

  it('[1.3.4] the uuid of id 0 and the id that would naturally get it', () => {
    const uuid = cloak.uuid('1f389dc46705a2eb');
    const nil = '00000000-0000-0000-0000-000000000000';
    expect(uuid.decode(nil)).toBe(0);
    const all = new Set<string>();
    for (let id = 0; id < 500; id++) {
      all.add(uuid.encode(id));
    }
    expect(all.size).toBe(500);
  });
});

describe('[1.4] bigint ids', () => {
  it('[1.4.1] ids above Number.MAX_SAFE_INTEGER only through decodeBigint', () => {
    const codec = cloak.base62(cloak.random('base62'));
    const id = 2n ** 63n - 1n;
    const text = codec.encode(id);
    expect(codec.decodeBigint(text)).toBe(id);
    expect(codec.decode(text)).toBeUndefined();
    expect(codec.encode(42n)).toBe(codec.encode(42));
    expect(codec.decodeBigint(codec.encode(42))).toBe(42n);
  });

  it('[1.4.2] uuids hold ids below 2^128', () => {
    const uuid = cloak.uuid(cloak.random('uuid'));
    const max = 2n ** 128n - 1n;
    expect(uuid.decodeBigint(uuid.encode(max))).toBe(max);
    expect(keyOf(() => uuid.encode(2n ** 128n))).toBe('leyyo.util.cloak.invalid-id');
  });

  it('[1.4.3] encode refuses an id whose masked form decode would refuse', () => {
    const codec = cloak.integer(cloak.random('integer'));
    const max = 10n ** 64n - 1n;
    expect(codec.decodeBigint(codec.encode(max))).toBe(max);
    expect(keyOf(() => codec.encode(10n ** 64n))).toBe('leyyo.util.cloak.invalid-id');
  });
});

describe('[1.5] developer errors', () => {
  it('[1.5.1] ids that are not non-negative integers', () => {
    const codec = cloak.integer('2135964870');
    for (const id of [-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1, -1n]) {
      expect(keyOf(() => codec.encode(id))).toBe('leyyo.util.cloak.invalid-id');
    }
  });

  it('[1.5.2] patterns of a wrong type, length or characters', () => {
    expect(keyOf(() => cloak.integer(7 as unknown as string))).toBe(
      'leyyo.util.cloak.invalid-pattern',
    );
    expect(keyOf(() => cloak.integer('213596487'))).toBe('leyyo.util.cloak.pattern-length');
    expect(keyOf(() => cloak.integer('2135964877'))).toBe('leyyo.util.cloak.duplicate-chars');
    expect(keyOf(() => cloak.integer('213596487a'))).toBe('leyyo.util.cloak.unknown-chars');
    expect(keyOf(() => cloak.uuid('1f389dc46705a2eg'))).toBe('leyyo.util.cloak.unknown-chars');
    expect(keyOf(() => cloak.custom('a'))).toBe('leyyo.util.cloak.pattern-length');
    expect(keyOf(() => cloak.custom('ab-'))).toBe('leyyo.util.cloak.unknown-chars');
  });

  it('[1.5.3] the pattern never goes into params', () => {
    const error = errorOf(() => cloak.integer('2135964877'));
    expect(error).toBeInstanceOf(DeveloperError);
    expect(JSON.stringify(error?.params)).not.toContain('213596487');
  });

  it('[1.5.4] minimum lengths out of range', () => {
    for (const minLength of [0, 33, 1.5]) {
      expect(keyOf(() => cloak.hex('8cb01fea364d9752', { minLength }))).toBe(
        'leyyo.util.cloak.invalid-min-length',
      );
    }
  });
});

describe('[1.6] random alphabets', () => {
  it('[1.6.1] a shuffled alphabet of the kind', () => {
    const pattern = cloak.random('lower');
    expect(Array.from(pattern).sort().join('')).toBe('abcdefghijklmnopqrstuvwxyz');
    expect(cloak.random('base62')).toHaveLength(62);
    expect(cloak.random('custom', 12)).toHaveLength(12);
  });

  it('[1.6.2] a custom length out of range and an unknown kind', () => {
    expect(keyOf(() => cloak.random('custom', 1))).toBe('leyyo.util.cloak.custom-length');
    expect(keyOf(() => cloak.random('custom', 63))).toBe('leyyo.util.cloak.custom-length');
    expect(keyOf(() => cloak.random('octal' as 'hex'))).toBe('leyyo.util.cloak.invalid-kind');
  });
});
