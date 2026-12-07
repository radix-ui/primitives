# @radix-ui/react-context

## 1.3.2

- Added `src` directory to published files for sourcemap support.

## 1.3.1

- Fixed broken type references for libraries that re-export Radix context hooks.

## 1.3.0

- Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag.

## 1.2.2

- Reverted breaking changes that caused compatibility issues with React Server Components.

## 1.2.1

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.

## 1.2.0

### > IMPORTANT: `@radix-ui/react-context` is marked for a minor release since it introduces additive overloaded types and function arguments. At release time, changesets will determine that its dependents should also be marked for a minor release, but this is not the case since it the only change for those packages impacts internal usage. In `radix-ui` this export is exposed from the `internal` module, whose exports do not impact public API and therefore do not follow semver.

Fixed runtime errors for `Form.Message`, `Form.Control`, `Form.Label` and `Form.ValidityState` that are correctly rendered outside of `Form.Field` components

### Other updates

## 1.1.4

- Added repository.directory to all package.json files

## 1.1.3

- Added `displayName` to context objects
