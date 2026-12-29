# Changelog

## 2.0.19 (2026-12-29)

circuit: the changelog of 2.0.18 says what changed (Retry-After on the refusal, http-394)

## 2.0.18 (2026-12-29)

circuit: the refusal of an open circuit carries `Retry-After`, in whole seconds (http-394)

## 2.0.17 (2026-12-28)

leyyo build and leyyo extract in place of the build chain and leyyo gen (cli-1087)

## 2.0.16 (2026-12-28)

the leyyo files stand in src/leyyo/ and names are FQN.of (fil.2); the system files are the ones every repository shares (tol.3.1); every lint rule of leyyo is on

## 2.0.15 (2026-12-25)

circuit: calls of before an outage neither take a trial nor open it; redis: a server that cannot serve now is unavailable

## 2.0.14 (2026-12-13)

Mark CircuitOpenError as a refusal made on purpose (server-534)
