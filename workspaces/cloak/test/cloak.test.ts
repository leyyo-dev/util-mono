import { inspect } from 'node:util';
import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { DeveloperError } from '@leyyo/core';
import { testTool } from '@leyyo/core/testing';
import { cloak, CloakKindItems, type CloakCodec } from '@leyyo/util-cloak';

const IDS = [0, 99, 567, 1209, 45678];

const encodeAll = (codec: CloakCodec): string[] => IDS.map((id) => codec.encode(id));

describe('the masked ids of the legacy mask-id', () => {
  test('[util-t34] integer, with and without padding', () => {
    assert.deepEqual(encodeAll(cloak.integer('5026417839', { minLength: 10 })), [
      '5067510371',
      '9904369746',
      '8404369746',
      '9543286538',
      '3742510371',
    ]);
    assert.deepEqual(encodeAll(cloak.integer('2135964870')), ['2', '00', '891', '0297', '74932']);
  });

  test('[util-t35] hex, lower, letter and base62', () => {
    assert.deepEqual(encodeAll(cloak.hex('8cb01fea364d9752')), ['8', '04', 'ad2', '6fd', '5f6a']);
    assert.deepEqual(encodeAll(cloak.lower('rcmjagsipdbuhonvqxzywletfk', { minLength: 10 })), [
      'rcjsbvlmby',
      'lkcapoyrpx',
      'lxyerguzrd',
      'opunztjbzc',
      'eumiuqejuw',
    ]);
    assert.deepEqual(
      encodeAll(cloak.letter('tbFIXNsfmcEMaHkAnvhBURzTerpKyYVQGJoOiSxqwuLdlWZPDCgj')),
      ['t', 'PC', 'Ps', 'HS', 'zvO'],
    );
    assert.deepEqual(
      encodeAll(
        cloak.base62('FrEJBMHLo90QGuzv7RsCYf2qSWkOex4yw8Uita1PhgX3K6d5ZDIVcpAlmTnjNb', {
          minLength: 10,
        }),
      ),
      ['FrJH0vfet6', 'aPgKZpjBGf', '9CfSe8PdAr', 'yVpmNJ97S8', 'dPcljEovqw'],
    );
  });

  test('[util-t36] uuid, with and without hyphens', () => {
    assert.deepEqual(encodeAll(cloak.uuid('1f389dc46705a2eb')).slice(0, 2), [
      '00000000-0000-0000-0000-000000000000',
      '80ab86ed-2c15-493f-f394-51c2de68ba07',
    ]);
    assert.deepEqual(encodeAll(cloak.uuid('d7b9c45a8e612f30', { hasHyphens: false })).slice(0, 2), [
      '00000000000000000000000000000000',
      '96209834f5d1acb77bca1d5f4389026e',
    ]);
  });
});

describe('round trips', () => {
  test('[util-t37] every kind decodes what it encodes', () => {
    for (const kind of CloakKindItems) {
      const codec =
        kind === 'custom'
          ? cloak.custom(cloak.random('custom', 7), { minLength: 4 })
          : kind === 'uuid'
            ? cloak.uuid(cloak.random(kind))
            : cloak[kind](cloak.random(kind), { minLength: 3 });
      for (let id = 0; id < 2000; id += 7) {
        const text = codec.encode(id);
        assert.equal(codec.decode(text), id, `${kind} ${String(id)}`);
      }
      assert.equal(codec.decode(codec.encode(Number.MAX_SAFE_INTEGER)), Number.MAX_SAFE_INTEGER);
    }
  });

  test('[util-t38] id 0 has a masked form also without padding', () => {
    const codec = cloak.integer('2135964870');
    assert.equal(codec.encode(0), '2');
    assert.equal(codec.decode('2'), 0);
  });

  test('[util-t39] the codec tells its kind, base and minimum length, never its pattern', () => {
    const codec = cloak.lower('rcmjagsipdbuhonvqxzywletfk', { minLength: 6 });
    assert.equal(codec.kind, 'lower');
    assert.equal(codec.base, 26);
    assert.equal(codec.minLength, 6);
    assert.deepEqual(JSON.parse(JSON.stringify(codec)), { kind: 'lower', base: 26, minLength: 6 });
    assert.ok(!inspect(codec).includes('rcmjagsipdbuhonvqxzywletfk'));
    assert.ok(!JSON.stringify(cloak.uuid('1f389dc46705a2eb')).includes('1f389dc46705a2eb'));
    assert.equal(cloak.uuid('1f389dc46705a2eb').minLength, 32);
  });
});

describe('refused texts', () => {
  const codec = cloak.integer('2135964870', { minLength: 4 });

  test('[util-t40] unknown characters, empty and too long texts', () => {
    assert.equal(codec.decode('12a4'), undefined);
    assert.equal(codec.decode(''), undefined);
    assert.equal(codec.decode('1'.repeat(65)), undefined);
    assert.equal(codec.decode(42 as unknown as string), undefined);
  });

  test('[util-t41] another spelling of the same id', () => {
    const text = codec.encode(567);
    const padded = cloak.integer('2135964870', { minLength: 6 }).encode(567);
    assert.equal(padded.startsWith(text.slice(0, 3)), true);
    assert.equal(codec.decode(padded), undefined);
    assert.equal(codec.decode(` ${text}`), undefined);
  });

  test('[util-t42] uuids with misplaced or missing hyphens', () => {
    const uuid = cloak.uuid('1f389dc46705a2eb');
    const text = uuid.encode(99);
    assert.equal(uuid.decode(text), 99);
    assert.equal(uuid.decode(text.replaceAll('-', '')), undefined);
    assert.equal(uuid.decode(`${text.slice(0, 9)}-${text.slice(9)}`), undefined);
    assert.equal(uuid.decode(text.slice(0, 20)), undefined);
    assert.equal(cloak.uuid('d7b9c45a8e612f30', { hasHyphens: false }).decode(text), undefined);
  });

  test('[util-t43] the uuid of id 0 and the id that would naturally get it', () => {
    const uuid = cloak.uuid('1f389dc46705a2eb');
    const nil = '00000000-0000-0000-0000-000000000000';
    assert.equal(uuid.decode(nil), 0);
    const all = new Set<string>();
    for (let id = 0; id < 500; id++) {
      all.add(uuid.encode(id));
    }
    assert.equal(all.size, 500);
  });
});

describe('bigint ids', () => {
  test('[util-t44] ids above Number.MAX_SAFE_INTEGER only through decodeBigint', () => {
    const codec = cloak.base62(cloak.random('base62'));
    const id = 2n ** 63n - 1n;
    const text = codec.encode(id);
    assert.equal(codec.decodeBigint(text), id);
    assert.equal(codec.decode(text), undefined);
    assert.equal(codec.encode(42n), codec.encode(42));
    assert.equal(codec.decodeBigint(codec.encode(42)), 42n);
  });

  test('[util-t45] uuids hold ids below 2^128', () => {
    const uuid = cloak.uuid(cloak.random('uuid'));
    const max = 2n ** 128n - 1n;
    assert.equal(uuid.decodeBigint(uuid.encode(max)), max);
    assert.equal(
      testTool.codeOf(() => uuid.encode(2n ** 128n)),
      'leyyo.util.cloak.invalid-id',
    );
  });

  test('[util-t46] encode refuses an id whose masked form decode would refuse', () => {
    const codec = cloak.integer(cloak.random('integer'));
    const max = 10n ** 64n - 1n;
    assert.equal(codec.decodeBigint(codec.encode(max)), max);
    assert.equal(
      testTool.codeOf(() => codec.encode(10n ** 64n)),
      'leyyo.util.cloak.invalid-id',
    );
  });
});

describe('developer errors', () => {
  test('[util-t47] ids that are not non-negative integers', () => {
    const codec = cloak.integer('2135964870');
    for (const id of [-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1, -1n]) {
      assert.equal(
        testTool.codeOf(() => codec.encode(id)),
        'leyyo.util.cloak.invalid-id',
      );
    }
  });

  test('[util-t48] patterns of a wrong type, length or characters', () => {
    assert.equal(
      testTool.codeOf(() => cloak.integer(7 as unknown as string)),
      'leyyo.util.cloak.invalid-pattern',
    );
    assert.equal(
      testTool.codeOf(() => cloak.integer('213596487')),
      'leyyo.util.cloak.pattern-length',
    );
    assert.equal(
      testTool.codeOf(() => cloak.integer('2135964877')),
      'leyyo.util.cloak.duplicate-chars',
    );
    assert.equal(
      testTool.codeOf(() => cloak.integer('213596487a')),
      'leyyo.util.cloak.unknown-chars',
    );
    assert.equal(
      testTool.codeOf(() => cloak.uuid('1f389dc46705a2eg')),
      'leyyo.util.cloak.unknown-chars',
    );
    assert.equal(
      testTool.codeOf(() => cloak.custom('a')),
      'leyyo.util.cloak.pattern-length',
    );
    assert.equal(
      testTool.codeOf(() => cloak.custom('ab-')),
      'leyyo.util.cloak.unknown-chars',
    );
  });

  test('[util-t49] the pattern never goes into params', () => {
    const error = testTool.errorOf(() => cloak.integer('2135964877'));
    assert.ok(error instanceof DeveloperError);
    assert.ok(!JSON.stringify(error.params).includes('213596487'));
  });

  test('[util-t197] the wrong characters of a pattern go only into $sensitive', () => {
    const duplicate = testTool.errorOf(() => cloak.custom('xyzx'));
    assert.ok(duplicate instanceof DeveloperError);
    assert.deepEqual(duplicate.sensitive, { duplicates: ['x'] });
    assert.equal(Object.hasOwn(duplicate.params, 'duplicates'), false);
    const unknown = testTool.errorOf(() => cloak.custom('ab-'));
    assert.ok(unknown instanceof DeveloperError);
    assert.deepEqual(unknown.sensitive, { unknown: ['-'] });
    assert.equal(Object.hasOwn(unknown.params, 'unknown'), false);
  });

  test('[util-t50] minimum lengths out of range', () => {
    for (const minLength of [0, 33, 1.5]) {
      assert.equal(
        testTool.codeOf(() => cloak.hex('8cb01fea364d9752', { minLength })),
        'leyyo.util.cloak.invalid-min-length',
      );
    }
  });
});

describe('random alphabets', () => {
  test('[util-t51] a shuffled alphabet of the kind', () => {
    const pattern = cloak.random('lower');
    assert.equal(Array.from(pattern).sort().join(''), 'abcdefghijklmnopqrstuvwxyz');
    assert.equal(cloak.random('base62').length, 62);
    assert.equal(cloak.random('custom', 12).length, 12);
  });

  test('[util-t52] a custom length out of range and an unknown kind', () => {
    assert.equal(
      testTool.codeOf(() => cloak.random('custom', 1)),
      'leyyo.util.cloak.custom-length',
    );
    assert.equal(
      testTool.codeOf(() => cloak.random('custom', 63)),
      'leyyo.util.cloak.custom-length',
    );
    assert.equal(
      testTool.codeOf(() => cloak.random('octal' as 'hex')),
      'leyyo.util.cloak.invalid-kind',
    );
  });
});
