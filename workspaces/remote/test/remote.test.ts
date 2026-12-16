import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { DeveloperError, Fqn } from '@leyyo/core';
import { testTool } from '@leyyo/core/testing';
import { RemoteService, remoteServices, type RemoteServiceOptions } from '@leyyo/util-remote';

describe('a remote service', () => {
  test('[util-t134] holds its options under the FQN of its class', () => {
    const token = (): string => 't';
    @Fqn('velo.stock.StockService')
    @RemoteService({ baseUrl: 'http://stock:8040/stock', remote: 'stock', token, timeoutMs: 3000 })
    class StockService {}
    const def = remoteServices.get(StockService);
    assert.equal(def.fqn, 'velo.stock.StockService');
    assert.equal(def.cls, StockService);
    assert.equal(def.remote, 'stock');
    assert.equal(def.timeoutMs, 3000);
    assert.equal(def.token, token);
    assert.equal(remoteServices.baseUrlOf(StockService), 'http://stock:8040/stock');
  });

  test('[util-t135] reads a baseUrl function when it is asked for', () => {
    let reads = 0;
    @RemoteService({
      baseUrl: () => {
        reads++;
        return 'http://orders:8040/orders';
      },
    })
    class OrderService {}
    assert.equal(reads, 0);
    assert.equal(remoteServices.baseUrlOf(OrderService), 'http://orders:8040/orders');
    assert.equal(reads, 1);
  });

  test('[util-t207] reads a gRPC target beside the HTTP address, and refuses one that is neither text nor a function', () => {
    @RemoteService({ baseUrl: 'http://stock:8040/stock', grpcTarget: () => 'stock:50052' })
    class StockService {}
    @RemoteService({ baseUrl: 'http://orders:8040/orders' })
    class OrderService {}
    assert.equal(remoteServices.grpcTargetOf(StockService), 'stock:50052');
    assert.equal(remoteServices.grpcTargetOf(OrderService), undefined);
    const error = testTool.errorOf(() => {
      remoteServices.check({ grpcTarget: 50052 as unknown as string });
    });
    assert.ok(error instanceof DeveloperError);
    assert.equal(error.code, 'leyyo.util.remote.invalid-options');
    assert.equal(error.params['option'], 'grpcTarget');
  });

  test('[util-t136] a class without @RemoteService is found as none, and get throws', () => {
    class Plain {
      readonly isPlain = true;
    }
    assert.equal(remoteServices.find(Plain), undefined);
    const error = testTool.errorOf(() => remoteServices.get(Plain));
    assert.ok(error instanceof DeveloperError);
    assert.equal(error.code, 'leyyo.util.remote.not-a-service');
  });
});

describe('options', () => {
  test('[util-t137] a wrong timeout, remote name or token fails as the class is defined', () => {
    const cases: Parameters<typeof RemoteService>[0][] = [
      { timeoutMs: 0 },
      { timeoutMs: 1.5 },
      { remote: 'Stock_Service' },
      { token: 'secret' as unknown as () => string },
    ];
    for (const options of cases) {
      const error = testTool.errorOf(() => {
        @RemoteService(options)
        class Wrong {}
        return Wrong;
      });
      assert.ok(error instanceof DeveloperError);
      assert.equal(error.code, 'leyyo.util.remote.invalid-options');
    }
  });

  test('[util-t187] each wrong option is raised with its own name and a message about it', () => {
    const cases: [RemoteServiceOptions, string][] = [
      [{ timeoutMs: 0 }, 'timeoutMs'],
      [{ remote: 'Stock_Service' }, 'remote'],
      [{ baseUrl: 42 as unknown as string }, 'baseUrl'],
      [{ token: 'secret' as unknown as () => string }, 'token'],
    ];
    for (const [options, option] of cases) {
      const error = testTool.errorOf(() => {
        remoteServices.check(options);
      });
      assert.ok(error instanceof DeveloperError);
      assert.equal(error.code, 'leyyo.util.remote.invalid-options');
      assert.equal(error.params['option'], option);
      assert.ok(error.message.startsWith(`${option} of @RemoteService must be`), error.message);
    }
  });

  test('[util-t138] retry and circuit are checked by their own packages', () => {
    const retry = testTool.errorOf(() => {
      remoteServices.check({ retry: { times: -1 } });
    });
    assert.equal((retry as DeveloperError).code, 'leyyo.util.retry.invalid-options');
    const circuit = testTool.errorOf(() => {
      remoteServices.check({ circuit: { failureRate: 2 } });
    });
    assert.equal((circuit as DeveloperError).code, 'leyyo.util.circuit.invalid-options');
  });
});
