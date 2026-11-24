import { inspect } from 'node:util';
import { DeveloperError } from '@leyyo/core';
import type { CloakKind } from './cloak-kind.ts';
import type { CloakCodec, CloakCodecInfo } from './types.ts';

/** The longest text `decode` reads; longer ones are refused before any work. */
const MAX_TEXT_LENGTH = 64;
/** The number of hex digits of a UUID. */
const UUID_LENGTH = 32;
/** The nil UUID without hyphens; the masked form of id `0` of a UUID cloak. */
const NIL_UUID = '0'.repeat(UUID_LENGTH);
/** The first id a UUID cannot hold. */
const UUID_LIMIT = 16n ** BigInt(UUID_LENGTH);
/** The largest id `decode` answers as a number. */
const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);

/**
 * The codec of one alphabet. A digit is shifted by the position of the previous character and
 * by its own place, so neighbouring ids look unrelated; short ids are padded the same way, and the
 * padding decodes to zero.
 */
export class CloakCodecImpl implements CloakCodec {
  readonly kind: CloakKind;
  readonly base: number;
  readonly minLength: number;
  /** The shuffled alphabet, the secret; never exposed. */
  private readonly _alphabet: string;
  /** The position of each character in `_alphabet`. */
  private readonly _positions: ReadonlyMap<string, number>;
  /** Whether ids are written as UUIDs. */
  private readonly _isUuid: boolean;
  /** Whether UUIDs carry their hyphens. */
  private readonly _hasHyphens: boolean;
  /** For UUIDs: the id whose natural form is the nil UUID; it takes the natural form of `0`. */
  private readonly _nilId: bigint;
  /** The first id this codec cannot write: one whose masked form `decode` would refuse. */
  private readonly _limit: bigint;

  constructor(kind: CloakKind, alphabet: string, minLength: number, hasHyphens = false) {
    this.kind = kind;
    this.base = alphabet.length;
    this.minLength = minLength;
    this._alphabet = alphabet;
    this._positions = new Map(Array.from(alphabet).map((char, index) => [char, index]));
    this._isUuid = kind === 'uuid';
    this._hasHyphens = this._isUuid && hasHyphens;
    this._limit = this._isUuid ? UUID_LIMIT : BigInt(this.base) ** BigInt(MAX_TEXT_LENGTH);
    this._nilId = this._isUuid ? (this._decodeRaw(NIL_UUID) ?? 0n) : 0n;
  }

  /** The masked form of `id`; see `CloakCodec.encode`. */
  encode(id: number | bigint): string {
    let value = this._check(id);
    if (this._isUuid) {
      if (value === 0n) {
        return this._format(NIL_UUID);
      }
      if (value === this._nilId) {
        value = 0n;
      }
    }
    return this._format(this._encodeRaw(value));
  }

  /** The id of a masked id, or `undefined`; see `CloakCodec.decode`. */
  decode(text: string): number | undefined {
    const value = this.decodeBigint(text);
    return value === undefined || value > MAX_SAFE ? undefined : Number(value);
  }

  /** The id of a masked id as a `bigint`; see `CloakCodec.decodeBigint`. */
  decodeBigint(text: string): bigint | undefined {
    if (typeof text !== 'string' || text.length === 0 || text.length > MAX_TEXT_LENGTH) {
      return undefined;
    }
    const raw = this._hasHyphens ? text.replaceAll('-', '') : text;
    if (this._isUuid && raw.length !== UUID_LENGTH) {
      return undefined;
    }
    let value: bigint | undefined;
    if (this._isUuid && raw === NIL_UUID) {
      value = 0n;
    } else {
      value = this._decodeRaw(raw);
      if (this._isUuid && value === 0n) {
        value = this._nilId;
      }
    }
    // One id has one masked form: other spellings (extra padding, misplaced hyphens) are refused.
    return value !== undefined && this.encode(value) === text ? value : undefined;
  }

  /** The public fields only; see `CloakCodec.toJSON`. */
  toJSON(): CloakCodecInfo {
    return { kind: this.kind, base: this.base, minLength: this.minLength };
  }

  /** What `console.log` and `util.inspect` show: the public fields only. */
  [inspect.custom](): CloakCodecInfo {
    return this.toJSON();
  }

  /** The id as a `bigint`, or a developer error when it is not one this codec can write. */
  private _check(id: number | bigint): bigint {
    let value: bigint | undefined;
    if (typeof id === 'bigint') {
      value = id;
    } else if (Number.isSafeInteger(id)) {
      value = BigInt(id);
    }
    if (value === undefined || value < 0n || value >= this._limit) {
      throw new DeveloperError(
        'leyyo.util.cloak.invalid-id',
        `A ${this.kind} cloak cannot write the id: it is no non-negative integer in its range`,
        {
          kind: this.kind,
          type: typeof id,
          hint: this._isUuid
            ? 'A uuid cloak writes non-negative integer ids below 2^128, given as a safe integer number or a bigint.'
            : `A cloak writes non-negative integer ids below ${String(this.base)}^${String(MAX_TEXT_LENGTH)} (at most ${String(MAX_TEXT_LENGTH)} characters, what decode reads), given as a safe integer number or a bigint.`,
          fix: 'Pass the id as it is stored, e.g. codec.encode(order.id); an id above Number.MAX_SAFE_INTEGER goes in as a bigint: codec.encode(BigInt(row.id)).',
        },
      );
    }
    return value;
  }

  /** The masked form of `value`, without the hyphens of a UUID. */
  private _encodeRaw(value: bigint): string {
    const base = BigInt(this.base);
    let encoded = '';
    let count = 0;
    let previous = 0;
    let rest = value;
    while (rest > 0n) {
      const next = rest / base;
      const index = (Number(rest - next * base) + previous + count) % this.base;
      encoded += this._alphabet.charAt(index);
      previous = index;
      count++;
      rest = next;
    }
    while (count < this.minLength) {
      const index = (previous + count) % this.base;
      encoded += this._alphabet.charAt(index);
      previous = index;
      count++;
    }
    return encoded;
  }

  /** The id of `raw`, or `undefined` when a character is not in the alphabet. */
  private _decodeRaw(raw: string): bigint | undefined {
    const base = BigInt(this.base);
    let value = 0n;
    let weight = 1n;
    let previous = 0;
    let count = 0;
    for (const char of raw) {
      const position = this._positions.get(char);
      if (position === undefined) {
        return undefined;
      }
      const index = (((position - previous - count) % this.base) + this.base) % this.base;
      value += weight * BigInt(index);
      weight *= base;
      previous = position;
      count++;
    }
    return value;
  }

  /** `raw` with the hyphens of a UUID, when the codec writes them. */
  private _format(raw: string): string {
    if (!this._hasHyphens) {
      return raw;
    }
    return [
      raw.slice(0, 8),
      raw.slice(8, 12),
      raw.slice(12, 16),
      raw.slice(16, 20),
      raw.slice(20),
    ].join('-');
  }
}
