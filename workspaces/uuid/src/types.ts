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
  /** Whether `text` is a UUID of any version, the nil and the max UUID included; any case. */
  isValid(text: unknown): text is string;
  /** The version of a UUID (`4`, `7`, ...); `undefined` when `text` is not one. */
  versionOf(text: unknown): number | undefined;
}
