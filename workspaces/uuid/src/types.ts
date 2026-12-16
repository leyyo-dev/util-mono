/**
 * Creates and reads UUIDs (RFC 9562).
 * @see RFC 9562
 */
export interface UuidTool {
  /** The nil UUID, `00000000-0000-0000-0000-000000000000`. */
  readonly nil: string;
  /** The max UUID, `ffffffff-ffff-ffff-ffff-ffffffffffff`. */
  readonly max: string;
  /** A random UUID (version 4). */
  v4(): string;
  /**
   * A UUID that starts with the current time (version 7): later ones sort after earlier ones, so
   * they make good database keys.
   */
  v7(): string;
  /**
   * Whether `text` is a UUID of any version, the nil, the max and the reserved UUIDs included; any
   * case.
   */
  isValid(text: unknown): text is string;
  /** The version of a UUID (`4`, `7`, ...); `undefined` when `text` is not one. */
  versionOf(text: unknown): number | undefined;
  /**
   * The reserved UUID `n`: all zeros but its last hex digits (`UUID_RESERVED_DIGITS`, 5 by
   * default), for fixed records a project seeds (`const SYSTEM_USER = uuidTool.reserved(1)`). Its
   * version digit is 0, so `v4` and `v7` never make one.
   * @throws {DeveloperError} `leyyo.uuid.reserved-out-of-range` when `n` is not an integer from 1
   * to the largest the digits hold; `leyyo.uuid.reserved-digits` when `UUID_RESERVED_DIGITS` is
   * not an integer from 1 to 12.
   */
  reserved(n: number): string;
  /** Whether `text` is a reserved UUID (see `reserved`); any case, the nil UUID is not one. */
  isReserved(text: unknown): boolean;
}
