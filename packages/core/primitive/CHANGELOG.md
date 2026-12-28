# @radix-ui/primitive

## 1.2.6

- Updated dependencies: `@radix-ui/utils@0.0.8`

## 1.2.5

- Updated dependencies: `@radix-ui/utils@0.0.7`

## 1.2.4

- Updated dependencies: `@radix-ui/utils@0.0.6`

## 1.2.3

- Updated dependencies: `@radix-ui/utils@0.0.5`

## 1.2.2

### > [!WARNING]

> This package is deprecated and no longer maintained. Do not use it internally or externally.

### Other updates

- Updated dependencies: `@radix-ui/utils@0.0.4`

## 1.2.1

- Improved the performance of hiding content outside of modal components. Elements that are never rendered are no longer marked, and `<script>` elements no longer prevent their ancestors from being hidden.
- Replaced the `aria-hidden` dependency with an internal implementation. Behavior of modal components is unchanged.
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
