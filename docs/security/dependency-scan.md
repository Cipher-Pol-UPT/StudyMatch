# Dependency scan

Raw results behind the dependencies section of [security.md](../security.md#dependencies). Run on 2026-12-04 against `main`.

## Backend: Trivy

`backend/target/studymatch-0.0.1-SNAPSHOT.jar` (every library inside the built jar), with Trivy 0.76.2.

| Severity | Package | Installed | Fixed in | CVE | Title |
| --- | --- | --- | --- | --- | --- |
| Critical | `org.apache.tomcat.embed:tomcat-embed-core` | 11.0.24 | 11.0.25, 10.1.58, 9.0.121 | CVE-2026-65182 | tomcat: Apache Tomcat: Security constraint bypass due to improper access control |
| Critical | `org.apache.tomcat.embed:tomcat-embed-core` | 11.0.24 | 11.0.25, 10.1.59, 9.0.121 | CVE-2026-65637 | tomcat: Apache Tomcat: Improper Input Validation allows HTTP/2 no-authority bypass of strict SNI validation |
| Critical | `org.apache.tomcat.embed:tomcat-embed-core` | 11.0.24 | 11.0.25, 10.1.58, 9.0.121 | CVE-2026-65905 | tomcat: Apache Tomcat: Authentication bypass via limited replay attack in DIGEST authenticator |
| Critical | `org.apache.tomcat.embed:tomcat-embed-core` | 11.0.24 | 11.0.25, 10.1.58, 9.0.121 | CVE-2026-68525 | tomcat: Apache Tomcat: Unauthorized resource access via FORM authentication bypass |
| High | `com.fasterxml.jackson.core:jackson-core` | 2.21.5 | 2.18.11, 2.21.7, 2.22.3 | CVE-2026-89407 | com.fasterxml.jackson/jackson-core: tools.jackson.core/jackson-core: Jackson-core: Denial of Service via regul |
| High | `com.fasterxml.jackson.core:jackson-core` | 2.21.5 | 2.21.7, 2.22.3, 2.18.11 | CVE-2026-89425 | com.fasterxml.jackson.core/jackson-core: Jackson-core: Denial of Service via unbounded StringBuilder growth du |
| High | `com.fasterxml.jackson.core:jackson-databind` | 2.21.5 | 2.18.10, 2.21.6, 2.22.2 | CVE-2026-68497 | com.fasterxml.jackson.core/jackson-databind: tools.jackson.core/jackson-databind: jackson-databind: CPU Denial |
| High | `com.fasterxml.jackson.core:jackson-databind` | 2.21.5 | 2.18.11, 2.21.7, 2.22.3 | CVE-2026-91776 | jackson-databind: com.fasterxml.jackson/jackson-core: jackson-databind: Denial of Service via unbounded cache  |
| High | `com.fasterxml.jackson.core:jackson-databind` | 2.21.5 | 2.21.7, 2.18.11, 2.22.3 | CVE-2026-91777 | com.fasterxml.jackson.core/jackson-databind: tools.jackson.core:jackson-databind: Jackson-databind: Denial of  |
| High | `tools.jackson.core:jackson-core` | 3.1.5 | 3.1.7, 3.2.2 | CVE-2026-89407 | com.fasterxml.jackson/jackson-core: tools.jackson.core/jackson-core: Jackson-core: Denial of Service via regul |
| High | `tools.jackson.core:jackson-core` | 3.1.5 | 3.1.7, 3.2.3 | CVE-2026-89425 | com.fasterxml.jackson.core/jackson-core: Jackson-core: Denial of Service via unbounded StringBuilder growth du |
| High | `tools.jackson.core:jackson-databind` | 3.1.5 | 3.2.2, 3.1.6 | CVE-2026-68497 | com.fasterxml.jackson.core/jackson-databind: tools.jackson.core/jackson-databind: jackson-databind: CPU Denial |
| High | `tools.jackson.core:jackson-databind` | 3.1.5 | 3.1.7, 3.2.3 | CVE-2026-91776 | jackson-databind: com.fasterxml.jackson/jackson-core: jackson-databind: Denial of Service via unbounded cache  |
| High | `tools.jackson.core:jackson-databind` | 3.1.5 | 3.1.7, 3.2.3 | CVE-2026-91777 | com.fasterxml.jackson.core/jackson-databind: tools.jackson.core:jackson-databind: Jackson-databind: Denial of  |
| Medium | `com.fasterxml.jackson.core:jackson-databind` | 2.21.5 | 2.18.10, 2.21.6, 2.22.2 | CVE-2026-19032 | com.fasterxml.jackson.core/jackson-databind: tools.jackson.core/jackson-databind: Jackson-databind: Uncontroll |
| Medium | `com.fasterxml.jackson.core:jackson-databind` | 2.21.5 | 2.18.10, 2.21.6, 2.22.2 | CVE-2026-83557 | com.fasterxml.jackson.core/jackson-databind: tools.jackson.core/jackson-databind: jackson-databind: Path trave |
| Medium | `tools.jackson.core:jackson-databind` | 3.1.5 | 3.1.6, 3.2.2 | CVE-2026-19032 | com.fasterxml.jackson.core/jackson-databind: tools.jackson.core/jackson-databind: Jackson-databind: Uncontroll |
| Medium | `tools.jackson.core:jackson-databind` | 3.1.5 | 3.1.6, 3.2.2 | CVE-2026-83557 | com.fasterxml.jackson.core/jackson-databind: tools.jackson.core/jackson-databind: jackson-databind: Path trave |

After #623 (2026-12-05), Spring Boot 4.1.3 brings Tomcat 11.0.27, Jackson 2.21.8 and Jackson 3.1.8. Trivy 0.77.0 on the new jar reads 137 libraries and finds 0 vulnerabilities.

## Frontend: Trivy

`frontend/package-lock.json`, with Trivy 0.76.2.

| Severity | Package | Installed | Fixed in | CVE | Title |
| --- | --- | --- | --- | --- | --- |
| Critical | `cross-spawn` | 7.0.6 | 7.1.0, 6.0.7 | CVE-2026-137199 | cross-spawn: cross-spawn: Command injection on Windows when spawning batch files |
| High | `cross-spawn` | 7.0.6 | 7.1.0, 6.0.7 | CVE-2026-137198 | cross-spawn: Argument injection on Windows via backslashes before a double quote |
| High | `react-router` | 7.18.4 | 7.18.5, 8.5.1 | CVE-2026-139995 | React Router: Unauthenticated denial of service via unbounded route-manifest path expansion during SSR documen |
| High | `react-router` | 7.18.4 | 7.18.5, 8.5.1 | CVE-2026-139996 | react-router: react-router: Application disruption via prototype pollution during data deserialization |

After #624 (2026-12-05), Trivy 0.77.0 on the new `package-lock.json` reads 83 packages and finds 0 vulnerabilities.

## Frontend: npm audit

`npm audit` on `frontend/`: 15 packages (1 critical, 5 high, 9 moderate). With `--omit=dev`, only 3 of them are in `dependencies`; the rest are build and lint tools that never reach the browser.

| Severity | Package | Range | Runtime | Advisories |
| --- | --- | --- | --- | --- |
| Critical | `cross-spawn` | 7.0.0 - 7.1.0 | yes | GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f |
| High | `react-router` | 7.0.0 - 7.18.4 | yes | GHSA-2rq8-3rm6-2w8f, GHSA-qhgm-jj2j-75wj |
| High | `react-router-dom` | 7.0.0-pre.0 - 7.18.4 | yes | through react-router |
| High | `undici` | 8.0.0 - 8.12.1 | no | GHSA-2m5v-pch6-74hx, GHSA-4qv8-2p9j-2685, GHSA-4w7w-5xrc-9h26, GHSA-55wc-3pg8-jfw6, GHSA-9fm3-97px-rjf6, GHSA-f72v-6w45-q472, GHSA-qrxm-fqhp-jwvm, GHSA-xjj6-f33q-929c |
| High | `vite` | 8.3.0 - 8.3.2 | no | GHSA-587h-7wmj-h5pm, GHSA-698v-4r3x-3vcv, GHSA-9jrq-w75r-8gcw, GHSA-r825-w8mm-5pxw, GHSA-rq7h-c2jc-7f22, GHSA-vfpm-58rq-9qcg |
| High | `zod` | <4.6.6 | no | GHSA-mrhx-c7xc-m3w5 |
| Moderate | `@eslint/config-array` | 0.23.0 - 0.23.5 | no | through minimatch |
| Moderate | `@typescript-eslint/eslint-plugin` | 6.16.0 - 8.72.2 | no | through @typescript-eslint/type-utils, @typescript-eslint/utils |
| Moderate | `@typescript-eslint/parser` | 6.16.0 - 8.72.2 | no | through @typescript-eslint/typescript-estree |
| Moderate | `@typescript-eslint/type-utils` | 6.16.0 - 8.72.2 | no | through @typescript-eslint/typescript-estree, @typescript-eslint/utils |
| Moderate | `@typescript-eslint/typescript-estree` | 6.16.0 - 8.72.2 | no | through minimatch |
| Moderate | `@typescript-eslint/utils` | 6.16.0 - 8.72.2 | no | through @typescript-eslint/typescript-estree |
| Moderate | `eslint` | 10.0.0-alpha.0 - 10.14.0 | no | through minimatch |
| Moderate | `minimatch` | 7.0.0 - 11.0.7 | no | GHSA-c859-jr93-m5j4, GHSA-g3hv-75wg-m249 |
| Moderate | `typescript-eslint` | <=8.72.2 | no | through @typescript-eslint/eslint-plugin, @typescript-eslint/parser, @typescript-eslint/typescript-estree, @typescript-eslint/utils |

After #624 (2026-12-05), `npm audit fix` moved 46 packages within their ranges, among them `react-router` and `react-router-dom` to 7.18.7, `cross-spawn` to 7.1.2, `vite` to 8.4.1, `undici` to 8.14.1, `zod` to 4.6.7 and `minimatch` to 11.0.10, and `package.json` now asks for `react-router-dom` 7.18.7 or later. `npm audit` finds 0 vulnerabilities, with and without `--omit=dev`.
