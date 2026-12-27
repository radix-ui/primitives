# @radix-ui/react-portal

## 1.3.3

- Updated dependencies: `@radix-ui/utils@0.0.8`, `@radix-ui/react-use-layout-effect@1.1.8`, `@radix-ui/react-primitive@2.2.6`

## 1.3.2

- Updated dependencies: `@radix-ui/react-use-layout-effect@1.1.7`, `@radix-ui/utils@0.0.7`, `@radix-ui/react-primitive@2.2.5`

## 1.3.1

- Fixed portal regression with nested layers inside a modal element when both open in the same update.
- Fixed nested modal layers that open later into an external container being hidden from the accessibility tree.
- Updated dependencies: `@radix-ui/react-primitive@2.2.4`

## 1.3.0

- Added `Portal.Provider` to set a default portal container via context.
- Fixed `Portal` re-rendering right after it mounts in React 18 and later, except during hydration.
- Fixed a hydration error when a `Portal` is given a `container` that already exists while hydrating.

## 1.2.3

- Added `src` directory to published files for sourcemap support.
- Updated dependencies: `@radix-ui/react-primitive@2.2.3`, `@radix-ui/react-use-layout-effect@1.1.6`

## 1.2.2

- Updated dependencies: `@radix-ui/react-primitive@2.2.2`

## 1.2.1

- Updated dependencies: `@radix-ui/react-primitive@2.2.1`, `@radix-ui/react-use-layout-effect@1.1.5`

## 1.2.0

- Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag.
- Updated dependencies: `@radix-ui/react-primitive@2.2.0`

## 1.1.18

- Updated dependencies: `@radix-ui/react-primitive@2.1.11`

## 1.1.17

- Reverted breaking changes that caused compatibility issues with React Server Components.
- Updated dependencies: `@radix-ui/react-primitive@2.1.10`, `@radix-ui/react-use-layout-effect@1.1.4`

## 1.1.16

- Updated dependencies: `@radix-ui/react-primitive@2.1.9`

## 1.1.15

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.
- Updated dependencies: `@radix-ui/react-primitive@2.1.8`, `@radix-ui/react-use-layout-effect@1.1.3`

## 1.1.14

- Improved tree-shaking so bundlers can drop unused components. Component parts are now marked `/* @__PURE__ */` and use named render functions instead of `Component.displayName = ...` assignments, which previously prevented dead-code elimination with some bundlers.
- Updated dependencies: `@radix-ui/react-primitive@2.1.7`, `@radix-ui/react-use-layout-effect@1.1.2`

## 1.1.13

- Updated dependencies: `@radix-ui/react-primitive@2.1.7`

## 1.1.12

- Updated dependencies: `@radix-ui/react-primitive@2.1.6`

## 1.1.11

- Added repository.directory to all package.json files
- Updated dependencies: `@radix-ui/react-primitive@2.1.5`, `@radix-ui/react-use-layout-effect@1.1.2`

## 1.1.10

- Updated dependencies: `@radix-ui/react-primitive@2.1.4`

## 1.1.9

- Replace deprecated 'ElementRef' with 'ComponentRef' (#3426)
- Updated dependencies: `@radix-ui/react-primitive@2.1.3`

## 1.1.8

- Updated dependencies: `@radix-ui/react-primitive@2.1.2`

## 1.1.7

- Updated dependencies: `@radix-ui/react-primitive@2.1.1`

## 1.1.6

- Updated dependencies: `@radix-ui/react-primitive@2.1.0`
