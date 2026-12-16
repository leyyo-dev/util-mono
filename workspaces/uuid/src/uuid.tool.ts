import { config, DeveloperError } from '@leyyo/core';
import { MAX, NIL, v4, v7, validate, version } from 'uuid';
import { UuidConfig } from './config/uuid.config.ts';
import type { UuidTool } from './types.ts';

/** The hex digits a reserved UUID uses when `UUID_RESERVED_DIGITS` is unset. */
const DEFAULT_RESERVED_DIGITS = 5;
/** The start of every reserved UUID: 12 digits at most are its own. */
const RESERVED_START = '00000000-0000-0000-0000-';
/** A reserved id of any digits: all zeros but the last 12 hex digits at most. */
const RESERVED_SHAPE = /^00000000-0000-0000-0000-[0-9a-f]{12}$/i;
/** A generator that makes only reserved UUIDs is broken: it gets this many tries. */
const MAX_TRIES = 5;

class UuidToolImpl implements UuidTool {
  readonly nil: string = NIL;
  readonly max: string = MAX;

  v4(): string {
    return this._fresh(v4);
  }

  v7(): string {
    return this._fresh(v7);
  }

  isValid(text: unknown): text is string {
    // The library knows no version 0, the version of a reserved id.
    return typeof text === 'string' && (validate(text) || RESERVED_SHAPE.test(text));
  }

  versionOf(text: unknown): number | undefined {
    return this.isValid(text) ? version(text) : undefined;
  }

  reserved(n: number): string {
    const digits = this._digits();
    const max = 16 ** digits - 1;
    if (!Number.isInteger(n) || n < 1 || n > max) {
      throw new DeveloperError(
        'leyyo.uuid.reserved-out-of-range',
        `A reserved UUID is numbered from 1 to ${String(max)}`,
        {
          n,
          digits,
          hint: 'UUID_RESERVED_DIGITS sets how many hex digits at the end a reserved UUID uses.',
          fix: 'Pass an integer in the range, or raise UUID_RESERVED_DIGITS.',
        },
      );
    }
    return RESERVED_START + n.toString(16).padStart(12, '0');
  }

  isReserved(text: unknown): boolean {
    if (typeof text !== 'string' || !RESERVED_SHAPE.test(text) || text === NIL) {
      return false;
    }
    const hex = text.replaceAll('-', '').toLowerCase();
    return /^0+$/.test(hex.slice(0, 32 - this._digits()));
  }

  /** The digits of a reserved UUID: `UUID_RESERVED_DIGITS`, checked. */
  private _digits(): number {
    // A project names its reserved ids at import (`const SYSTEM_USER = reserved(1)`), before the
    // config loads: then the sources are peeked.
    const section = config.isLoaded ? config.get(UuidConfig) : config.$leyyo.peek(UuidConfig);
    const digits = section?.reservedDigits ?? DEFAULT_RESERVED_DIGITS;
    if (!Number.isInteger(digits) || digits < 1 || digits > 12) {
      throw new DeveloperError(
        'leyyo.uuid.reserved-digits',
        'UUID_RESERVED_DIGITS must be an integer from 1 to 12',
        {
          digits,
          fix: 'Set UUID_RESERVED_DIGITS to the hex digits a reserved UUID uses, 5 by default.',
        },
      );
    }
    return digits;
  }

  /**
   * An id of `make` that is not reserved: one in the range is made again, silently, at most
   * `MAX_TRIES` times. `v4` and `v7` never make one (their version digit is not 0), so it costs one
   * comparison and guards against a broken generator.
   * @throws {DeveloperError} `leyyo.uuid.reserved-only` when every try was reserved.
   */
  private _fresh(make: () => string): string {
    for (let index = 0; index < MAX_TRIES; index++) {
      const id = make();
      // Every reserved id starts with this, whatever the digits; no config is read here, so an id
      // is made also before the config loads.
      if (!id.startsWith(RESERVED_START)) {
        return id;
      }
    }
    throw new DeveloperError(
      'leyyo.uuid.reserved-only',
      `The UUID generator made ${String(MAX_TRIES)} reserved ids in a row`,
      {
        hint: 'A reserved UUID has the version digit 0; a working v4 or v7 generator never makes one.',
      },
    );
  }
}

/** Creates and reads UUIDs; see `UuidTool`. */
export const uuidTool: UuidTool = new UuidToolImpl();
