# @radix-ui/react-accordion

## 1.3.8

- Updated dependencies: `@radix-ui/utils@0.0.8`, `@radix-ui/react-collapsible@1.2.8`, `@radix-ui/react-collection@1.2.6`, `@radix-ui/react-use-controllable-state@1.3.6`, `@radix-ui/react-primitive@2.2.6`, `@radix-ui/react-id@1.1.9`

## 1.3.7

- Updated dependencies: `@radix-ui/react-collapsible@1.2.7`, `@radix-ui/react-collection@1.2.5`, `@radix-ui/utils@0.0.7`, `@radix-ui/react-primitive@2.2.5`, `@radix-ui/react-id@1.1.8`, `@radix-ui/react-use-controllable-state@1.3.5`

## 1.3.6

- Updated dependencies: `@radix-ui/react-collapsible@1.2.6`, `@radix-ui/utils@0.0.6`, `@radix-ui/react-use-controllable-state@1.3.4`, `@radix-ui/react-collection@1.2.4`, `@radix-ui/react-primitive@2.2.4`

## 1.3.5

- Updated dependencies: `@radix-ui/react-id@1.1.7`, `@radix-ui/react-collapsible@1.2.5`

## 1.3.4

- Added `src` directory to published files for sourcemap support.
- Updated dependencies: `@radix-ui/react-collapsible@1.2.4`, `@radix-ui/react-collection@1.2.3`, `@radix-ui/react-compose-refs@1.1.7`, `@radix-ui/react-context@1.3.2`, `@radix-ui/react-direction@1.2.2`, `@radix-ui/react-id@1.1.6`, `@radix-ui/react-primitive@2.2.3`, `@radix-ui/react-use-controllable-state@1.3.3`, `@radix-ui/utils@0.0.5`

## 1.3.3

- Updated dependencies: `@radix-ui/utils@0.0.4`, `@radix-ui/react-collapsible@1.2.3`, `@radix-ui/react-use-controllable-state@1.3.2`, `@radix-ui/react-collection@1.2.2`, `@radix-ui/react-primitive@2.2.2`

## 1.3.2

- Updated dependencies: `@radix-ui/react-use-controllable-state@1.3.1`, `@radix-ui/primitive@1.2.1`, `@radix-ui/react-context@1.3.1`, `@radix-ui/react-collapsible@1.2.2`, `@radix-ui/react-collection@1.2.1`, `@radix-ui/react-compose-refs@1.1.6`, `@radix-ui/react-direction@1.2.1`, `@radix-ui/react-id@1.1.5`, `@radix-ui/react-primitive@2.2.1`

## 1.3.1

- Fixed a type regression where callback props that were previously declared as methods rejected handlers whose parameter is narrower than the prop's.
- Updated dependencies: `@radix-ui/react-collapsible@1.2.1`

## 1.3.0

- Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag.
- Migrated `Accordion` to an updated collection implementation. This is an implementation detail and does not affect the public API.
- Updated dependencies: `@radix-ui/react-collection@1.2.0`, `@radix-ui/primitive@1.2.0`, `@radix-ui/react-collapsible@1.2.0`, `@radix-ui/react-context@1.3.0`, `@radix-ui/react-direction@1.2.0`, `@radix-ui/react-primitive@2.2.0`, `@radix-ui/react-use-controllable-state@1.3.0`

## 1.2.21

- Updated dependencies: `@radix-ui/react-collapsible@1.1.21`, `@radix-ui/react-direction@1.1.5`, `@radix-ui/react-primitive@2.1.11`, `@radix-ui/react-collection@1.1.16`

## 1.2.20

- Reverted breaking changes that caused compatibility issues with React Server Components.
- Updated dependencies: `@radix-ui/react-collapsible@1.1.20`, `@radix-ui/react-collection@1.1.15`, `@radix-ui/react-compose-refs@1.1.5`, `@radix-ui/react-context@1.2.2`, `@radix-ui/react-direction@1.1.4`, `@radix-ui/react-id@1.1.4`, `@radix-ui/react-primitive@2.1.10`, `@radix-ui/react-use-controllable-state@1.2.6`

## 1.2.19

- Updated dependencies: `@radix-ui/react-collection@1.1.14`, `@radix-ui/react-primitive@2.1.9`, `@radix-ui/react-collapsible@1.1.19`

## 1.2.18

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.
- Updated dependencies: `@radix-ui/primitive@1.1.7`, `@radix-ui/react-collapsible@1.1.18`, `@radix-ui/react-collection@1.1.13`, `@radix-ui/react-compose-refs@1.1.4`, `@radix-ui/react-context@1.2.1`, `@radix-ui/react-direction@1.1.3`, `@radix-ui/react-id@1.1.3`, `@radix-ui/react-primitive@2.1.8`, `@radix-ui/react-use-controllable-state@1.2.5`

## 1.2.17

- Improved tree-shaking so bundlers can drop unused components. Component parts are now marked `/* @__PURE__ */` and use named render functions instead of `Component.displayName = ...` assignments, which previously prevented dead-code elimination with some bundlers.
- Updated dependencies: `@radix-ui/react-collapsible@1.1.17`, `@radix-ui/react-use-controllable-state@1.2.4`, `@radix-ui/primitive@1.1.6`, `@radix-ui/react-collection@1.1.12`, `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-context@1.2.0`, `@radix-ui/react-direction@1.1.2`, `@radix-ui/react-id@1.1.2`, `@radix-ui/react-primitive@2.1.7`

## 1.2.16

- Updated dependencies: `@radix-ui/primitive@1.1.5`, `@radix-ui/react-context@1.2.0`, `@radix-ui/react-collapsible@1.1.16`, `@radix-ui/react-collection@1.1.12`

## 1.2.15

- Updated dependencies: `@radix-ui/react-primitive@2.1.7`, `@radix-ui/react-collapsible@1.1.15`, `@radix-ui/react-collection@1.1.11`

## 1.2.14

- Fixed `Duplicate index signature` errors that surfaced when consuming multiple packages together.
- Updated dependencies: `@radix-ui/react-primitive@2.1.6`, `@radix-ui/react-collection@1.1.10`, `@radix-ui/react-collapsible@1.1.14`

## 1.2.13

- Added repository.directory to all package.json files
- Updated dependencies: `@radix-ui/react-collapsible@1.1.13`, `@radix-ui/react-collection@1.1.9`, `@radix-ui/react-direction@1.1.2`, `@radix-ui/primitive@1.1.4`, `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-context@1.1.4`, `@radix-ui/react-id@1.1.2`, `@radix-ui/react-primitive@2.1.5`, `@radix-ui/react-use-controllable-state@1.2.3`

## 1.2.12

- Updated dependencies: `@radix-ui/primitive@1.1.3`, `@radix-ui/react-context@1.1.3`, `@radix-ui/react-collapsible@1.1.12`, `@radix-ui/react-collection@1.1.8`, `@radix-ui/react-primitive@2.1.4`

## 1.2.11

- Replace deprecated 'ElementRef' with 'ComponentRef' (#3426)
- Updated dependencies: `@radix-ui/react-collapsible@1.1.11`, `@radix-ui/react-collection@1.1.7`, `@radix-ui/react-primitive@2.1.3`

## 1.2.10

- Updated dependencies: `@radix-ui/react-collection@1.1.6`, `@radix-ui/react-primitive@2.1.2`, `@radix-ui/react-collapsible@1.1.10`

## 1.2.9

- Updated dependencies: `@radix-ui/react-collection@1.1.5`, `@radix-ui/react-primitive@2.1.1`, `@radix-ui/react-collapsible@1.1.9`

## 1.2.8

- Updated dependencies: `@radix-ui/react-collapsible@1.1.8`

## 1.2.7

- Updated dependencies: `@radix-ui/react-use-controllable-state@1.2.2`, `@radix-ui/react-collapsible@1.1.7`

## 1.2.6

- Updated dependencies: `@radix-ui/react-use-controllable-state@1.2.1`, `@radix-ui/react-collapsible@1.1.6`

## 1.2.5

- Minor improvements to `useControllableState` to enhance performance, reduce surface area for bugs, and log warnings when misused (#3455)
- Updated dependencies: `@radix-ui/react-collection@1.1.4`, `@radix-ui/react-use-controllable-state@1.2.0`, `@radix-ui/react-collapsible@1.1.5`, `@radix-ui/react-primitive@2.1.0`
