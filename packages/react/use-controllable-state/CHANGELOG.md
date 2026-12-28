# @radix-ui/react-use-controllable-state

## 1.3.6

- Updated dependencies: `@radix-ui/utils@0.0.8`, `@radix-ui/react-use-layout-effect@1.1.8`, `@radix-ui/react-use-effect-event@0.0.9`

## 1.3.5

- Updated dependencies: `@radix-ui/react-use-layout-effect@1.1.7`, `@radix-ui/utils@0.0.7`, `@radix-ui/react-use-effect-event@0.0.8`

## 1.3.4

- Updated dependencies: `@radix-ui/utils@0.0.6`

## 1.3.3

- Added `src` directory to published files for sourcemap support.
- Updated dependencies: `@radix-ui/react-use-layout-effect@1.1.6`, `@radix-ui/utils@0.0.5`, `@radix-ui/react-use-effect-event@0.0.7`

## 1.3.2

- Updated dependencies: `@radix-ui/utils@0.0.4`

## 1.3.1

- Updated dependencies: `@radix-ui/env-check@0.0.2`, `@radix-ui/primitive@1.2.1`, `@radix-ui/react-use-effect-event@0.0.6`, `@radix-ui/react-use-layout-effect@1.1.5`

## 1.3.0

- Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag.
- Updated dependencies: `@radix-ui/primitive@1.2.0`

## 1.2.6

- Reverted breaking changes that caused compatibility issues with React Server Components.
- Updated dependencies: `@radix-ui/react-use-effect-event@0.0.5`, `@radix-ui/react-use-layout-effect@1.1.4`

## 1.2.5

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.
- Updated dependencies: `@radix-ui/primitive@1.1.7`, `@radix-ui/react-use-effect-event@0.0.4`, `@radix-ui/react-use-layout-effect@1.1.3`

## 1.2.4

- Fix dev-only checks with conditional exports to drop dev-warnings from production builds.
- Updated dependencies: `@radix-ui/primitive@1.1.6`, `@radix-ui/react-use-effect-event@0.0.3`, `@radix-ui/react-use-layout-effect@1.1.2`

## 1.2.3

- Added repository.directory to all package.json files
- Updated dependencies: `@radix-ui/react-use-effect-event@0.0.3`, `@radix-ui/react-use-layout-effect@1.1.2`

## 1.2.2

- Updated dependencies: `@radix-ui/react-use-effect-event@0.0.2`

## 1.2.1

- Updated dependencies: `@radix-ui/react-use-effect-event@0.0.1`

## 1.2.0

- Minor improvements to `useControllableState` to enhance performance, reduce surface area for bugs, and log warnings when misused (#3455)
