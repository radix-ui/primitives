# @radix-ui/react-focus-guards

## 1.2.4

- Updated dependencies: `@radix-ui/utils@0.0.8`

## 1.2.3

- Fixed document and window event handlers, focus guards, active element lookups, and computed styles in components rendered into another window or iframe.
- Updated dependencies: `@radix-ui/utils@0.0.7`

## 1.2.2

- Added `src` directory to published files for sourcemap support.

## 1.2.1

- Internal refactoring; no public-facing changes.

## 1.2.0

- Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag.

## 1.1.6

- Reverted breaking changes that caused compatibility issues with React Server Components.

## 1.1.5

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.

## 1.1.4

- Fixed a performance bottleneck where opening an overlay re-scanned the document and re-inserted the focus guards on every mount, forcing a synchronous reflow. The shared guard pair is now cached and only written to the DOM when their edge position actually changes.
- Added repository.directory to all package.json files

## 1.1.3

- Added internal prop types
