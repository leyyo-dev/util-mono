import type { CloakKind } from './cloak-kind.ts';

/** The options of a cloak. */
export interface CloakOptions {
  /** The shortest masked id; shorter ones are padded. `1` by default, at most `32`. */
  readonly minLength?: number;
}

/** The options of a cloak that writes ids as UUIDs. */
export interface CloakUuidOptions {
  /** Whether the masked id has the hyphens of a UUID (`8-4-4-4-12`); `true` by default. */
  readonly hasHyphens?: boolean;
}

/**
 * Turns the ids of one entity into masked ids and back. Its alphabet is the secret: anyone who
 * knows it can read the ids, so it comes from a `@Secret` config field and is never shown.
 */
export interface CloakCodec {
  /** The alphabet it writes with. */
  readonly kind: CloakKind;
  /** The number of characters in its alphabet. */
  readonly base: number;
  /** The shortest masked id. */
  readonly minLength: number;
  /**
   * The masked form of `id`, a non-negative integer.
   * @throws {DeveloperError} `leyyo.util.cloak.invalid-id` when `id` is negative, not an integer
   * or a number above `Number.MAX_SAFE_INTEGER`, or too large: its masked form would be longer
   * than the 64 characters `decode` reads (2^128 and above for a UUID).
   */
  encode(id: number | bigint): string;
  /**
   * The id of a masked id; `undefined` when `text` is not one this cloak wrote (an unknown
   * character, another form of the same id, too long) or the id is above
   * `Number.MAX_SAFE_INTEGER`. The text comes from outside, so callers answer `undefined` like a
   * missing record.
   */
  decode(text: string): number | undefined;
  /** The id of a masked id as a `bigint`, for ids of any size; `undefined` as with `decode`. */
  decodeBigint(text: string): bigint | undefined;
  /** The public fields only, so a logged or serialized codec never shows its alphabet. */
  toJSON(): CloakCodecInfo;
}

/** What a codec shows of itself when it is logged or serialized. */
export interface CloakCodecInfo {
  readonly kind: CloakKind;
  readonly base: number;
  readonly minLength: number;
}

/**
 * Masks incremental integer ids (e.g. database sequences), so ids shown outside a service cannot
 * be counted or guessed: `cloak.integer(pattern).encode(42)`. Each method takes the alphabet of
 * its kind in a shuffled order, the secret of the cloak. This is obfuscation, not encryption.
 * @throws {DeveloperError} `leyyo.util.cloak.invalid-pattern` when the pattern is not a string,
 * `leyyo.util.cloak.pattern-length` when it does not have the length of the alphabet,
 * `leyyo.util.cloak.duplicate-chars` / `leyyo.util.cloak.unknown-chars` when a character repeats
 * or is not in the alphabet, `leyyo.util.cloak.invalid-min-length` for a `minLength` out of range.
 */
export interface Cloak {
  /** Writes ids with digits: a shuffled `0-9`. */
  integer(pattern: string, options?: CloakOptions): CloakCodec;
  /** Writes ids with hex digits: a shuffled `0-9a-f`. */
  hex(pattern: string, options?: CloakOptions): CloakCodec;
  /** Writes ids with letters: a shuffled `a-zA-Z`. */
  letter(pattern: string, options?: CloakOptions): CloakCodec;
  /** Writes ids with lower case letters: a shuffled `a-z`. */
  lower(pattern: string, options?: CloakOptions): CloakCodec;
  /** Writes ids with upper case letters: a shuffled `A-Z`. */
  upper(pattern: string, options?: CloakOptions): CloakCodec;
  /** Writes ids with digits and lower case letters: a shuffled `0-9a-z`. */
  base36(pattern: string, options?: CloakOptions): CloakCodec;
  /** Writes ids with digits and letters: a shuffled `0-9a-zA-Z`. */
  base62(pattern: string, options?: CloakOptions): CloakCodec;
  /**
   * Writes ids as UUIDs: a shuffled `0-9a-f`, always 32 hex digits. Id `0` is the nil UUID.
   */
  uuid(pattern: string, options?: CloakUuidOptions): CloakCodec;
  /** Writes ids with the given characters: 2 to 62 distinct characters of `0-9a-zA-Z`. */
  custom(pattern: string, options?: CloakOptions): CloakCodec;
  /**
   * A new shuffled alphabet of `kind`, to be put into the config once. Never create one per
   * process: masked ids would change on every start and every pod.
   */
  random(kind: Exclude<CloakKind, 'custom'>): string;
  /**
   * A new alphabet of `length` (2 to 62) characters of `0-9a-zA-Z`, for `custom`.
   * @throws {DeveloperError} `leyyo.util.cloak.custom-length` for a length out of range.
   */
  random(kind: 'custom', length: number): string;
}
