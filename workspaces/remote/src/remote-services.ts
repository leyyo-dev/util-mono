import { DeveloperError, nameOf, registry, type AnyClass } from '@leyyo/core';
import { circuits } from '@leyyo/util-circuit';
import { retryTool } from '@leyyo/util-retry';
import type { RemoteServiceDef, RemoteServiceOptions, RemoteServices } from './types.ts';
import { FQN } from './leyyo/namespace.ts';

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

  grpcTargetOf(cls: AnyClass): string | undefined {
    const { grpcTarget } = this.get(cls);
    return typeof grpcTarget === 'function' ? grpcTarget() : grpcTarget;
  }

  check(options: RemoteServiceOptions): void {
    const { timeoutMs, remote, baseUrl, token, grpcTarget } = options;
    if (
      grpcTarget !== undefined &&
      typeof grpcTarget !== 'string' &&
      typeof grpcTarget !== 'function'
    ) {
      throw new DeveloperError(
        'leyyo.util.remote.invalid-options',
        `grpcTarget of @RemoteService must be a string or a function, not a ${typeof grpcTarget}`,
        {
          option: 'grpcTarget',
          type: typeof grpcTarget,
          hint: 'grpcTarget is the host:port every gRPC client of the service dials; it differs per environment, so it is read from the config.',
          fix: 'Pass a function that reads it from the config: @RemoteService({ grpcTarget: () => config.get(XConfig).grpcTarget }).',
        },
      );
    }
    if (timeoutMs !== undefined && !(Number.isInteger(timeoutMs) && timeoutMs > 0)) {
      throw new DeveloperError(
        'leyyo.util.remote.invalid-options',
        `timeoutMs of @RemoteService must be a whole number of milliseconds above 0: ${String(timeoutMs)}`,
        {
          option: 'timeoutMs',
          value: timeoutMs,
          hint: 'timeoutMs is how long every client of the service waits for an answer; 0, a fraction or a negative number cannot be waited for.',
          fix: "Give a whole number of milliseconds, e.g. @RemoteService({ baseUrl: () => config.get(XConfig).baseUrl, timeoutMs: 3000 }), or leave it out for the transport's default.",
        },
      );
    }
    if (remote !== undefined && !REMOTE_PATTERN.test(remote)) {
      throw new DeveloperError(
        'leyyo.util.remote.invalid-options',
        `remote of @RemoteService must be lowercase kebab-case: ${remote}`,
        {
          option: 'remote',
          value: remote,
          hint: 'remote is the name of the service on the hub and the remote of its call endpoints, written like the names of services.',
          fix: "Write it in lowercase kebab-case, e.g. @RemoteService({ remote: 'stock-service', baseUrl: () => config.get(XConfig).baseUrl }).",
        },
      );
    }
    if (baseUrl !== undefined && typeof baseUrl !== 'string' && typeof baseUrl !== 'function') {
      throw new DeveloperError(
        'leyyo.util.remote.invalid-options',
        `baseUrl of @RemoteService must be a string or a function, not a ${typeof baseUrl}`,
        {
          option: 'baseUrl',
          type: typeof baseUrl,
          hint: 'baseUrl is where every client of the service sends its calls; it differs per environment, so it is read from the config.',
          fix: 'Pass a function that reads it from the config: @RemoteService({ baseUrl: () => config.get(XConfig).baseUrl }).',
        },
      );
    }
    if (token !== undefined && typeof token !== 'function') {
      throw new DeveloperError(
        'leyyo.util.remote.invalid-options',
        `token of @RemoteService must be a function that gives the token, not a ${typeof token}`,
        {
          option: 'token',
          type: typeof token,
          hint: 'A token expires and is renewed, so the client asks for it on every call; a fixed value would also put a secret into the code.',
          fix: 'Pass a function that gives the current token, e.g. @RemoteService({ token: oidcClientCredentials({ ... }) }).',
        },
      );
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

const remoteServiceDef = registry.define<RemoteServiceOptions, 'class'>({
  fqn: FQN.of('RemoteService'),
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
