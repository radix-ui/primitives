# @radix-ui/react-accessible-icon

## 1.2.7

- Updated dependencies: `@radix-ui/utils@0.0.8`, `@radix-ui/react-visually-hidden@1.2.19`

## 1.2.6

- Updated dependencies: `@radix-ui/utils@0.0.7`, `@radix-ui/react-visually-hidden@1.2.18`

## 1.2.5

- Updated dependencies: `@radix-ui/utils@0.0.6`, `@radix-ui/react-visually-hidden@1.2.17`

## 1.2.4

- Fixed `AccessibleIcon` throwing when its child is a lazy reference, such as an icon rendered by an async Server Component.

## 1.2.3

- Added `src` directory to published files for sourcemap support.
- Updated dependencies: `@radix-ui/react-visually-hidden@1.2.16`

## 1.2.2

- Updated dependencies: `@radix-ui/react-visually-hidden@1.2.15`

## 1.2.1

- Updated dependencies: `@radix-ui/react-visually-hidden@1.2.14`

## 1.2.0

- Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag.
- Updated dependencies: `@radix-ui/react-visually-hidden@1.2.13`

## 1.1.16

- Updated dependencies: `@radix-ui/react-visually-hidden@1.2.12`

## 1.1.15

- Reverted breaking changes that caused compatibility issues with React Server Components.
- Updated dependencies: `@radix-ui/react-visually-hidden@1.2.11`

## 1.1.14

- Updated dependencies: `@radix-ui/react-visually-hidden@1.2.10`

## 1.1.13

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.
- Updated dependencies: `@radix-ui/react-visually-hidden@1.2.9`

## 1.1.12

- Improved tree-shaking so bundlers can drop unused components. Component parts are now marked `/* @__PURE__ */` and use named render functions instead of `Component.displayName = ...` assignments, which previously prevented dead-code elimination with some bundlers.
- Updated dependencies: `@radix-ui/react-visually-hidden@1.2.8`

## 1.1.11

- Updated dependencies: `@radix-ui/react-visually-hidden@1.2.7`

## 1.1.10

- Updated dependencies: `@radix-ui/react-visually-hidden@1.2.6`

## 1.1.9

- Added repository.directory to all package.json files
- Updated dependencies: `@radix-ui/react-visually-hidden@1.2.5`

## 1.1.8

- Updated dependencies: `@radix-ui/react-visually-hidden@1.2.4`

## 1.1.7

- Updated dependencies: `@radix-ui/react-visually-hidden@1.2.3`

## 1.1.6

- Updated dependencies: `@radix-ui/react-visually-hidden@1.2.2`

## 1.1.5

- Updated dependencies: `@radix-ui/react-visually-hidden@1.2.1`

## 1.1.4

- Updated dependencies: `@radix-ui/react-visually-hidden@1.2.0`
