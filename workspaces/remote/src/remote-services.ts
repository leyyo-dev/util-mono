import { DeveloperError, nameOf, registry, type AnyClass } from '@leyyo/core';
import { circuits } from '@leyyo/util-circuit';
import { retryTool } from '@leyyo/util-retry';
import type { RemoteServiceDef, RemoteServiceOptions, RemoteServices } from './types.ts';

/** A `remote` name: lowercase kebab-case. */
const REMOTE_PATTERN = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

class RemoteServicesImpl implements RemoteServices {
  get(cls: AnyClass): RemoteServiceDef {
    const def = this.find(cls);
    if (def === undefined) {
      throw new DeveloperError(
        'leyyo.util.remote.not-a-service',
        `${cls.name} is no remote service; it has no @RemoteService`,
        {
          target: cls.name,
          hint: 'A client names the service it calls by its class, and the class holds the definition.',
          fix: `Write the service once: @RemoteService({ baseUrl: () => config.get(XConfig).baseUrl, timeoutMs: 3000 }) export class ${cls.name} {}`,
        },
      );
    }
    return def;
  }

  find(cls: AnyClass): RemoteServiceDef | undefined {
    const [entry] = registry.decoratorsOf(cls, { def: remoteServiceDef });
    if (entry === undefined) {
      return undefined;
    }
    return { ...(entry.options as RemoteServiceOptions), fqn: nameOf(cls), cls };
  }

  baseUrlOf(cls: AnyClass): string | undefined {
    const { baseUrl } = this.get(cls);
    return typeof baseUrl === 'function' ? baseUrl() : baseUrl;
  }

  check(options: RemoteServiceOptions): void {
    const { timeoutMs, remote, baseUrl, token } = options;
    const problem =
      timeoutMs !== undefined && !(Number.isInteger(timeoutMs) && timeoutMs > 0)
        ? `timeoutMs must be a whole number of milliseconds above 0: ${String(timeoutMs)}`
        : remote !== undefined && !REMOTE_PATTERN.test(remote)
          ? `remote must be lowercase kebab-case: ${remote}`
          : baseUrl !== undefined && typeof baseUrl !== 'string' && typeof baseUrl !== 'function'
            ? 'baseUrl must be a string or a function that reads it from the config'
            : token !== undefined && typeof token !== 'function'
              ? 'token must be a function that gives the token'
              : undefined;
    if (problem !== undefined) {
      throw new DeveloperError('leyyo.util.remote.invalid-options', problem, {
        hint: 'The options of @RemoteService are read by every client of the service.',
        fix: "Fix the option: @RemoteService({ baseUrl: () => config.get(XConfig).baseUrl, remote: 'stock-service', timeoutMs: 3000 })",
      });
    }
    if (options.retry !== undefined) {
      retryTool.check(options.retry);
    }
    if (options.circuit !== undefined) {
      circuits.check(options.circuit);
    }
  }
}

/** The services defined with `@RemoteService`. */
export const remoteServices: RemoteServices = new RemoteServicesImpl();

const remoteServiceDef = registry.define<RemoteServiceOptions>({
  fqn: 'leyyo.util.remote.RemoteService',
  targets: ['class'],
  validate: (options) => {
    remoteServices.check(options);
  },
});

/**
 * Defines a service this one calls, once, on an empty class named after it; the class's FQN
 * names it everywhere (logs, the hub, its circuit). Clients refer to the class:
 * ```ts
 * @RemoteService({
 *   baseUrl: () => config.get(StockConfig).baseUrl,
 *   token: oidcClientCredentials({ ... }),
 *   timeoutMs: 3000,
 *   circuit: { failureRate: 0.5 },
 * })
 * export class StockService {}
 *
 * @Remote(StockService)
 * export class StockRemote extends StockApi {}
 * ```
 * @throws {DeveloperError} `leyyo.util.remote.invalid-options` as the class is defined.
 */
export const RemoteService = remoteServiceDef.factory((options: RemoteServiceOptions = {}) =>
  remoteServiceDef.decorate(options),
);
