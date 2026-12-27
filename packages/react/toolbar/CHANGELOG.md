# @radix-ui/react-toolbar

## 1.2.8

- Updated dependencies: `@radix-ui/utils@0.0.8`, `@radix-ui/react-roving-focus@1.3.1`, `@radix-ui/react-toggle-group@1.2.8`, `@radix-ui/react-primitive@2.2.6`, `@radix-ui/react-separator@1.2.6`

## 1.2.7

- Fixed arrow key navigation landing on the wrong item inside an open shadow root.
- Updated dependencies: `@radix-ui/react-roving-focus@1.3.0`, `@radix-ui/utils@0.0.7`, `@radix-ui/react-toggle-group@1.2.7`, `@radix-ui/react-primitive@2.2.5`, `@radix-ui/react-separator@1.2.5`

## 1.2.6

- Updated dependencies: `@radix-ui/utils@0.0.6`, `@radix-ui/react-roving-focus@1.2.6`, `@radix-ui/react-toggle-group@1.2.6`, `@radix-ui/react-primitive@2.2.4`, `@radix-ui/react-separator@1.2.4`

## 1.2.5

- Updated dependencies: `@radix-ui/react-roving-focus@1.2.5`, `@radix-ui/react-toggle-group@1.2.5`

## 1.2.4

- Added `src` directory to published files for sourcemap support.
- Updated dependencies: `@radix-ui/react-context@1.3.2`, `@radix-ui/react-direction@1.2.2`, `@radix-ui/react-primitive@2.2.3`, `@radix-ui/react-roving-focus@1.2.4`, `@radix-ui/react-separator@1.2.3`, `@radix-ui/react-toggle-group@1.2.4`, `@radix-ui/utils@0.0.5`

## 1.2.3

- Updated dependencies: `@radix-ui/utils@0.0.4`, `@radix-ui/react-roving-focus@1.2.3`, `@radix-ui/react-toggle-group@1.2.3`, `@radix-ui/react-primitive@2.2.2`, `@radix-ui/react-separator@1.2.2`

## 1.2.2

- Updated dependencies: `@radix-ui/primitive@1.2.1`, `@radix-ui/react-context@1.3.1`, `@radix-ui/react-direction@1.2.1`, `@radix-ui/react-primitive@2.2.1`, `@radix-ui/react-roving-focus@1.2.2`, `@radix-ui/react-separator@1.2.1`, `@radix-ui/react-toggle-group@1.2.2`

## 1.2.1

- Updated dependencies: `@radix-ui/react-roving-focus@1.2.1`, `@radix-ui/react-toggle-group@1.2.1`

## 1.2.0

- Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag.
- Updated dependencies: `@radix-ui/primitive@1.2.0`, `@radix-ui/react-context@1.3.0`, `@radix-ui/react-direction@1.2.0`, `@radix-ui/react-primitive@2.2.0`, `@radix-ui/react-roving-focus@1.2.0`, `@radix-ui/react-separator@1.2.0`, `@radix-ui/react-toggle-group@1.2.0`

## 1.1.20

- Updated dependencies: `@radix-ui/react-roving-focus@1.1.20`, `@radix-ui/react-direction@1.1.5`, `@radix-ui/react-primitive@2.1.11`, `@radix-ui/react-separator@1.1.16`, `@radix-ui/react-toggle-group@1.1.20`

## 1.1.19

- Reverted breaking changes that caused compatibility issues with React Server Components.
- Updated dependencies: `@radix-ui/react-context@1.2.2`, `@radix-ui/react-direction@1.1.4`, `@radix-ui/react-primitive@2.1.10`, `@radix-ui/react-roving-focus@1.1.19`, `@radix-ui/react-separator@1.1.15`, `@radix-ui/react-toggle-group@1.1.19`

## 1.1.18

- Updated dependencies: `@radix-ui/react-primitive@2.1.9`, `@radix-ui/react-roving-focus@1.1.18`, `@radix-ui/react-separator@1.1.14`, `@radix-ui/react-toggle-group@1.1.18`

## 1.1.17

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.
- Updated dependencies: `@radix-ui/primitive@1.1.7`, `@radix-ui/react-context@1.2.1`, `@radix-ui/react-direction@1.1.3`, `@radix-ui/react-primitive@2.1.8`, `@radix-ui/react-roving-focus@1.1.17`, `@radix-ui/react-separator@1.1.13`, `@radix-ui/react-toggle-group@1.1.17`

## 1.1.16

- Improved tree-shaking so bundlers can drop unused components. Component parts are now marked `/* @__PURE__ */` and use named render functions instead of `Component.displayName = ...` assignments, which previously prevented dead-code elimination with some bundlers.
- Updated dependencies: `@radix-ui/react-roving-focus@1.1.16`, `@radix-ui/react-separator@1.1.12`, `@radix-ui/react-toggle-group@1.1.16`, `@radix-ui/primitive@1.1.6`, `@radix-ui/react-context@1.2.0`, `@radix-ui/react-direction@1.1.2`, `@radix-ui/react-primitive@2.1.7`

## 1.1.15

- Fixed menu items, tab triggers, toolbar links, and select items intercepting `Space`/`Enter` keys that originate from focusable descendants.
- Updated dependencies: `@radix-ui/primitive@1.1.5`, `@radix-ui/react-context@1.2.0`, `@radix-ui/react-roving-focus@1.1.15`, `@radix-ui/react-toggle-group@1.1.15`

## 1.1.14

- Updated dependencies: `@radix-ui/react-primitive@2.1.7`, `@radix-ui/react-roving-focus@1.1.14`, `@radix-ui/react-separator@1.1.11`, `@radix-ui/react-toggle-group@1.1.14`

## 1.1.13

- Updated dependencies: `@radix-ui/react-toggle-group@1.1.13`, `@radix-ui/react-primitive@2.1.6`, `@radix-ui/react-roving-focus@1.1.13`, `@radix-ui/react-separator@1.1.10`

## 1.1.12

- Added repository.directory to all package.json files
- Updated dependencies: `@radix-ui/react-direction@1.1.2`, `@radix-ui/primitive@1.1.4`, `@radix-ui/react-context@1.1.4`, `@radix-ui/react-primitive@2.1.5`, `@radix-ui/react-roving-focus@1.1.12`, `@radix-ui/react-separator@1.1.9`, `@radix-ui/react-toggle-group@1.1.12`

## 1.1.11

- Updated dependencies: `@radix-ui/primitive@1.1.3`, `@radix-ui/react-context@1.1.3`, `@radix-ui/react-primitive@2.1.4`, `@radix-ui/react-roving-focus@1.1.11`, `@radix-ui/react-toggle-group@1.1.11`, `@radix-ui/react-separator@1.1.8`

## 1.1.10

- Replace deprecated 'ElementRef' with 'ComponentRef' (#3426)
- Updated dependencies: `@radix-ui/react-roving-focus@1.1.10`, `@radix-ui/react-toggle-group@1.1.10`, `@radix-ui/react-separator@1.1.7`, `@radix-ui/react-primitive@2.1.3`

## 1.1.9

- Updated dependencies: `@radix-ui/react-primitive@2.1.2`, `@radix-ui/react-roving-focus@1.1.9`, `@radix-ui/react-separator@1.1.6`, `@radix-ui/react-toggle-group@1.1.9`

## 1.1.8

- Updated dependencies: `@radix-ui/react-primitive@2.1.1`, `@radix-ui/react-roving-focus@1.1.8`, `@radix-ui/react-separator@1.1.5`, `@radix-ui/react-toggle-group@1.1.8`

## 1.1.7

- Updated dependencies: `@radix-ui/react-roving-focus@1.1.7`, `@radix-ui/react-toggle-group@1.1.7`

## 1.1.6

- Updated dependencies: `@radix-ui/react-roving-focus@1.1.6`, `@radix-ui/react-toggle-group@1.1.6`

## 1.1.5

- Updated dependencies: `@radix-ui/react-roving-focus@1.1.5`, `@radix-ui/react-toggle-group@1.1.5`

## 1.1.4

- Updated dependencies: `@radix-ui/react-roving-focus@1.1.4`, `@radix-ui/react-toggle-group@1.1.4`, `@radix-ui/react-primitive@2.1.0`, `@radix-ui/react-separator@1.1.4`
