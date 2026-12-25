import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { redisErrors } from '@leyyo/util-redis';

// Stand-ins for the errors of node-redis: the classification reads their class names, so each
// gets a prototype whose constructor carries that name.
function redisError(name: string, message: string, extra: object = {}): Error {
  const error = new Error(message);
  const named = Object.defineProperty(() => undefined, 'name', { value: name });
  const proto = Object.create(Error.prototype) as object;
  Object.defineProperty(proto, 'constructor', { value: named });
  Object.setPrototypeOf(error, proto);
  return Object.assign(error, extra);
}
const reply = (message: string): Error => redisError('ErrorReply', message);

const CLASSES = {
  authentication: 'authentication',
  quota: 'quota',
  query: 'query',
  timeout: 'timeout',
  unavailable: 'unavailable',
} as const;

describe('kinds of node-redis errors', () => {
  test('[util-t127] error replies by their prefix and class', () => {
    assert.equal(
      redisErrors.classOf(reply('WRONGPASS invalid password'), CLASSES),
      'authentication',
    );
    assert.equal(redisErrors.classOf(reply('NOPERM no rights'), CLASSES), 'authentication');
    assert.equal(redisErrors.classOf(reply('OOM command not allowed'), CLASSES), 'quota');
    assert.equal(redisErrors.classOf(reply('ERR unknown index velo:bikes'), CLASSES), 'query');
  });

  test('[util-t209] a server that cannot serve now is unavailable, not a wrong query', () => {
    for (const message of [
      'LOADING Redis is loading the dataset in memory',
      'BUSY Redis is busy running a script.',
      "READONLY You can't write against a read only replica.",
      "MASTERDOWN Link with MASTER is down and replica-serve-stale-data is set to 'no'.",
      'NOREPLICAS Not enough good replicas to write.',
      'CLUSTERDOWN The cluster is down',
      'TRYAGAIN Multiple keys request during rehashing of slot',
      'MISCONF Redis is configured to save RDB snapshots',
    ]) {
      assert.equal(redisErrors.classOf(reply(message), CLASSES), 'unavailable', message);
    }
    // Not `BUSY`: a group or a key that exists already.
    for (const message of ['BUSYGROUP Consumer Group name already exists', 'BUSYKEY Target key']) {
      assert.equal(redisErrors.classOf(reply(message), CLASSES), 'query', message);
    }
  });

  test('[util-t128] a transaction is read by its first failed reply', () => {
    const failed = redisError('MultiErrorReply', 'transaction failed', {
      replies: ['OK', reply('OOM no room'), 'OK'],
    });
    assert.equal(redisErrors.classOf(failed, CLASSES), 'quota');
    assert.equal(
      redisErrors.classOf(redisError('MultiErrorReply', 'failed', { replies: ['OK'] }), CLASSES),
      'query',
    );
  });

  test('[util-t129] a lost connection and a command out of time', () => {
    assert.equal(
      redisErrors.classOf(redisError('ClientClosedError', 'closed'), CLASSES),
      'unavailable',
    );
    assert.equal(
      redisErrors.classOf(redisError('ConnectionTimeoutError', 'slow'), CLASSES),
      'unavailable',
    );
    assert.equal(redisErrors.classOf(redisError('TimeoutError', 'late'), CLASSES), 'timeout');
    const refused = Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' });
    assert.equal(redisErrors.classOf(refused, CLASSES), 'unavailable');
  });

  test('[util-t130] anything else, and a kind the driver left out, give undefined', () => {
    assert.equal(redisErrors.classOf('not an error', CLASSES), undefined);
    assert.equal(redisErrors.classOf(new Error('something else'), CLASSES), undefined);
    assert.equal(
      redisErrors.classOf(redisError('TimeoutError', 'late'), { unavailable: 'down' }),
      undefined,
    );
  });

  test('[util-t131] a plain error with the prefix of a server reply is a refused command', () => {
    assert.equal(redisErrors.classOf(new Error('TSDB: invalid timestamp'), CLASSES), 'query');
    assert.equal(
      redisErrors.classOf(new Error('WRONGTYPE Operation against a key'), CLASSES),
      'query',
    );
    const pipeline = Object.assign(new Error('pipeline'), {
      replies: [1, new Error('ERR syntax')],
    });
    assert.equal(redisErrors.classOf(pipeline, CLASSES), 'query');
  });
});
