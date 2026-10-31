import { MAX, NIL, v4, v7, validate, version } from 'uuid';
import type { UuidTool } from './types.ts';

class UuidToolImpl implements UuidTool {
  readonly nil: string = NIL;
  readonly max: string = MAX;

  v4(): string {
    return v4();
  }

  v7(): string {
    return v7();
  }

  isValid(text: unknown): text is string {
    return typeof text === 'string' && validate(text);
  }

  versionOf(text: unknown): number | undefined {
    return this.isValid(text) ? version(text) : undefined;
  }
}

/** Creates and reads UUIDs; see `UuidTool`. */
export const uuidTool: UuidTool = new UuidToolImpl();
