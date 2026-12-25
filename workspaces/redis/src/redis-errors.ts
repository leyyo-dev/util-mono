import { networkErrors } from '@leyyo/core';
import type { RedisErrorClasses, RedisErrors } from './types.ts';

/** The classes of node-redis's errors that mean the connection is gone. */
const CONNECTION_ERRORS: ReadonlySet<string> = new Set([
  'ConnectionTimeoutError',
  'SocketClosedUnexpectedlyError',
  'SocketTimeoutError',
  'ClientClosedError',
  'ClientOfflineError',
  'ReconnectStrategyError',
]);

/** The classes of the error replies of the server. */
const REPLY_ERRORS: ReadonlySet<string> = new Set([
  'ErrorReply',
  'SimpleError',
  'BlobError',
  'MultiErrorReply',
]);

/** The classes of a command that ran out of time on a connection that stayed. */
const TIMEOUT_ERRORS: ReadonlySet<string> = new Set([
  'TimeoutError',
  'CommandTimeoutDuringMaintenanceError',
]);

/**
 * The replies of a server that cannot serve now, whatever the command was: it loads its data, runs
 * a long script, is a replica (a client left on it after a failover), lost its primary, its
 * replicas or its cluster, moves the slot, or cannot save and so takes no writes.
 */
const NOT_SERVING = /^(LOADING|BUSY|READONLY|MASTERDOWN|NOREPLICAS|CLUSTERDOWN|TRYAGAIN|MISCONF)\b/;

class RedisErrorsImpl implements RedisErrors {
  classOf<C>(e: unknown, classes: RedisErrorClasses<C>): C | undefined {
    if (!(e instanceof Error)) {
      return undefined;
    }
    const kind = e.constructor.name;
    if (CONNECTION_ERRORS.has(kind) || CONNECTION_ERRORS.has(e.name)) {
      return classes.unavailable;
    }
    const reply = this._replyOf(e);
    if (/^(WRONGPASS|NOAUTH|NOPERM)/.test(reply.message)) {
      return classes.authentication;
    }
    if (reply.message.startsWith('OOM')) {
      return classes.quota;
    }
    if (NOT_SERVING.test(reply.message)) {
      return classes.unavailable;
    }
    // An error reply by its class, or by the prefix of the server's message (`ERR`, `WRONGTYPE`,
    // a module's own such as `TSDB`) where a library hands it over as a plain error.
    if (
      REPLY_ERRORS.has(reply.constructor.name) ||
      REPLY_ERRORS.has(kind) ||
      /^(ERR|WRONGTYPE|TSDB)\b/.test(reply.message)
    ) {
      return classes.query;
    }
    if (TIMEOUT_ERRORS.has(kind) || TIMEOUT_ERRORS.has(e.name)) {
      return classes.timeout;
    }
    // A socket that broke or timed out, also in the `cause` chain or an aggregate's `errors`.
    const isSocket = [e.name, kind].some((n) => n.includes('Socket') || n.includes('Timeout'));
    return isSocket || networkErrors.isNetwork(e) ? classes.unavailable : undefined;
  }

  /** The first failed reply of a transaction (`MultiErrorReply`), else the error itself. */
  private _replyOf(e: Error): Error {
    const replies = 'replies' in e && Array.isArray(e.replies) ? (e.replies as unknown[]) : [];
    const failed = replies.find((r) => r instanceof Error);
    return failed instanceof Error ? failed : e;
  }
}

/** The classification of node-redis's errors. */
export const redisErrors: RedisErrors = new RedisErrorsImpl();
