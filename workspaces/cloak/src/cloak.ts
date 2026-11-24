import { randomInt } from 'node:crypto';
import { DeveloperError } from '@leyyo/core';
import { CloakKindItems, type CloakKind } from './cloak-kind.ts';
import { CloakCodecImpl } from './codec.ts';
import type { Cloak, CloakCodec, CloakOptions, CloakUuidOptions } from './types.ts';

/** Every character a pattern may hold; each kind takes a range of it. */
const CHARS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** The alphabet of each kind except `custom`: its start in `CHARS` and its length. */
const RANGES: Readonly<Record<Exclude<CloakKind, 'custom'>, readonly [number, number]>> = {
  integer: [0, 10],
  hex: [0, 16],
  letter: [10, 52],
  lower: [10, 26],
  upper: [36, 26],
  base36: [0, 36],
  base62: [0, 62],
  uuid: [0, 16],
};

/** The largest `minLength`. */
const MAX_MIN_LENGTH = 32;
/** The length of a UUID without hyphens, the fixed `minLength` of a UUID cloak. */
const UUID_LENGTH = 32;

class CloakImpl implements Cloak {
  integer(pattern: string, options: CloakOptions = {}): CloakCodec {
    return this._create('integer', pattern, options);
  }

  hex(pattern: string, options: CloakOptions = {}): CloakCodec {
    return this._create('hex', pattern, options);
  }

  letter(pattern: string, options: CloakOptions = {}): CloakCodec {
    return this._create('letter', pattern, options);
  }

  lower(pattern: string, options: CloakOptions = {}): CloakCodec {
    return this._create('lower', pattern, options);
  }

  upper(pattern: string, options: CloakOptions = {}): CloakCodec {
    return this._create('upper', pattern, options);
  }

  base36(pattern: string, options: CloakOptions = {}): CloakCodec {
    return this._create('base36', pattern, options);
  }

  base62(pattern: string, options: CloakOptions = {}): CloakCodec {
    return this._create('base62', pattern, options);
  }

  uuid(pattern: string, options: CloakUuidOptions = {}): CloakCodec {
    this._checkPattern('uuid', pattern, this._alphabet('uuid'), true);
    return new CloakCodecImpl('uuid', pattern, UUID_LENGTH, options.hasHyphens ?? true);
  }

  custom(pattern: string, options: CloakOptions = {}): CloakCodec {
    this._checkPattern('custom', pattern, CHARS, false);
    return new CloakCodecImpl('custom', pattern, this._checkMinLength(options.minLength));
  }

  random(kind: CloakKind, length?: number): string {
    if (kind === 'custom') {
      if (length === undefined || !Number.isSafeInteger(length) || length < 2 || length > 62) {
        throw new DeveloperError(
          'leyyo.util.cloak.custom-length',
          `A custom alphabet needs a length from 2 to 62: ${String(length)}`,
          {
            min: 2,
            max: 62,
            hint: 'A custom alphabet takes 2 to 62 distinct characters of 0-9a-zA-Z, so its length must be an integer in that range.',
            fix: "Pass a length from 2 to 62: cloak.random('custom', 20).",
          },
        );
      }
      return this._shuffle(CHARS).slice(0, length);
    }
    if (!(CloakKindItems as readonly string[]).includes(kind)) {
      throw new DeveloperError('leyyo.util.cloak.invalid-kind', `Unknown kind of cloak: ${kind}`, {
        kind,
        hint: `random() makes the alphabet of a kind of cloak; the kinds are ${CloakKindItems.join(', ')}.`,
        fix: "Pass one of the kinds: cloak.random('base62'), or cloak.random('custom', 20) for a custom alphabet.",
      });
    }
    return this._shuffle(this._alphabet(kind));
  }

  /** A codec of `kind` after checking its pattern and options. */
  private _create(
    kind: Exclude<CloakKind, 'custom' | 'uuid'>,
    pattern: string,
    options: CloakOptions,
  ): CloakCodec {
    this._checkPattern(kind, pattern, this._alphabet(kind), true);
    return new CloakCodecImpl(kind, pattern, this._checkMinLength(options.minLength));
  }

  /** The ordered alphabet of `kind`. */
  private _alphabet(kind: Exclude<CloakKind, 'custom'>): string {
    const [start, length] = RANGES[kind];
    return CHARS.slice(start, start + length);
  }

  /**
   * Checks that `pattern` holds distinct characters of `source`, all of them when `isFull`.
   * The pattern is the secret, so it never goes into params; the wrong characters only into
   * `$sensitive`.
   */
  private _checkPattern(kind: CloakKind, pattern: string, source: string, isFull: boolean): void {
    if (typeof pattern !== 'string') {
      throw new DeveloperError(
        'leyyo.util.cloak.invalid-pattern',
        `The ${kind} pattern is no string but a ${typeof pattern}`,
        {
          kind,
          type: typeof pattern,
          hint: 'The pattern is the shuffled alphabet of the cloak, its secret, and is always a string.',
          fix: `Make one once with cloak.random('${kind}'${kind === 'custom' ? ', length' : ''}), keep it in a @Secret() field of the config and pass it: cloak.${kind}(config.order).`,
        },
      );
    }
    const chars = Array.from(pattern);
    const isLengthValid = isFull
      ? chars.length === source.length
      : chars.length >= 2 && chars.length <= source.length;
    if (!isLengthValid) {
      throw new DeveloperError(
        'leyyo.util.cloak.pattern-length',
        `The ${kind} pattern has ${String(chars.length)} characters instead of ${isFull ? String(source.length) : `2 to ${String(source.length)}`}`,
        {
          kind,
          length: chars.length,
          expected: isFull ? source.length : `2-${String(source.length)}`,
          hint: isFull
            ? `A ${kind} pattern is its whole alphabet in a shuffled order, so it has exactly ${String(source.length)} characters.`
            : `A custom pattern has 2 to ${String(source.length)} distinct characters of 0-9a-zA-Z.`,
          fix: isFull
            ? `Make the pattern with cloak.random('${kind}') and use it as it is, without adding or dropping characters.`
            : "Make the pattern with cloak.random('custom', length), length from 2 to 62.",
        },
      );
    }
    const duplicates = chars.filter((char, index) => chars.indexOf(char) !== index);
    if (duplicates.length > 0) {
      throw new DeveloperError(
        'leyyo.util.cloak.duplicate-chars',
        `The ${kind} pattern repeats a character`,
        {
          kind,
          $sensitive: { duplicates },
          hint: 'Each character of the pattern stands for one digit, so a repeated one would make two ids write the same text.',
          fix: `Make the pattern with cloak.random('${kind}'${kind === 'custom' ? ', length' : ''}) instead of writing it by hand.`,
        },
      );
    }
    const unknown = chars.filter((char) => !source.includes(char));
    if (unknown.length > 0) {
      throw new DeveloperError(
        'leyyo.util.cloak.unknown-chars',
        `The ${kind} pattern has characters outside its alphabet`,
        {
          kind,
          $sensitive: { unknown },
          hint: `A ${kind} pattern holds only the characters of its alphabet, so masked ids stay in the form the kind promises.`,
          fix: `Make the pattern with cloak.random('${kind}'${kind === 'custom' ? ', length' : ''}), or pick the kind whose alphabet the pattern has.`,
        },
      );
    }
  }

  /** `minLength`, `1` when not given. */
  private _checkMinLength(minLength: number | undefined): number {
    if (minLength === undefined) {
      return 1;
    }
    if (!Number.isSafeInteger(minLength) || minLength < 1 || minLength > MAX_MIN_LENGTH) {
      throw new DeveloperError(
        'leyyo.util.cloak.invalid-min-length',
        `minLength of a cloak must be an integer from 1 to ${String(MAX_MIN_LENGTH)}: ${String(minLength)}`,
        {
          min: 1,
          max: MAX_MIN_LENGTH,
          hint: `minLength is the shortest masked id, an integer from 1 to ${String(MAX_MIN_LENGTH)}.`,
          fix: `Pass an integer from 1 to ${String(MAX_MIN_LENGTH)}, e.g. cloak.base62(pattern, { minLength: 8 }), or leave it out for 1.`,
        },
      );
    }
    return minLength;
  }

  /** `value` in a random order (Fisher-Yates with a cryptographic random source). */
  private _shuffle(value: string): string {
    const chars = Array.from(value);
    for (let index = chars.length - 1; index > 0; index--) {
      const other = randomInt(index + 1);
      const swap = chars[index] ?? '';
      chars[index] = chars[other] ?? '';
      chars[other] = swap;
    }
    return chars.join('');
  }
}

/** Masks incremental integer ids; see `Cloak`. */
export const cloak: Cloak = new CloakImpl();
