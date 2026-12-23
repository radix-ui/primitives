# @radix-ui/react-direction

## 1.2.2

- Added `src` directory to published files for sourcemap support.

## 1.2.1

- Internal refactoring; no public-facing changes.

## 1.2.0

- Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag.

## 1.1.5

- Internal refactoring only; no behavioral or API changes.

## 1.1.4

- Reverted breaking changes that caused compatibility issues with React Server Components.

## 1.1.3

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.

## 1.1.2

- Added `use client` directive to module entrypoint
- Added repository.directory to all package.json files
