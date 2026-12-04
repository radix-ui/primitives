# @radix-ui/primitive

## 1.2.1

- Move development checks to a standalone package. This is an implementation detail and does not require any changes to your code.
- Improved the performance of hiding content outside of modal components. Elements that are never rendered are no longer marked, and `<script>` elements no longer prevent their ancestors from being hidden.
- Replaced the `aria-hidden` dependency with an internal implementation. Behavior of modal components is unchanged.
- Internal refactoring; no public-facing changes.
- Updated dependencies: `@radix-ui/env-check@0.0.2`

## 1.2.0

- Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag.

## 1.1.7

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.

## 1.1.6

- Fix dev-only checks with conditional exports to drop dev-warnings from production builds.

## 1.1.5

- Accounted for missing event arguments passed to `composeEventHandlers`

## 1.1.4

- Added repository.directory to all package.json files

## 1.1.3

- Added internal DOM utilities
