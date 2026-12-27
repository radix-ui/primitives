# @radix-ui/react-switch

## 1.4.8

- Fixed form controls resetting when the form's `reset` event is canceled.
- Updated dependencies: `@radix-ui/utils@0.0.8`, `@radix-ui/react-use-controllable-state@1.3.6`, `@radix-ui/react-primitive@2.2.6`, `@radix-ui/react-use-callback-ref@1.1.9`, `@radix-ui/react-use-size@1.1.10`

## 1.4.7

- Fixed `Switch` not resetting with its form when rendered into another window's document.
- Fixed `Switch` not being treated as disabled inside a disabled `fieldset`.
- Fixed uncontrolled `Switch` components resetting to a stale default on form reset.
- Fixed `Switch` form values not matching their state after a reset.
- Fixed document and window event handlers, focus guards, active element lookups, and computed styles in components rendered into another window or iframe.
- Updated dependencies: `@radix-ui/utils@0.0.7`, `@radix-ui/react-primitive@2.2.5`, `@radix-ui/react-use-callback-ref@1.1.8`, `@radix-ui/react-use-controllable-state@1.3.5`, `@radix-ui/react-use-size@1.1.9`

## 1.4.6

- Updated dependencies: `@radix-ui/utils@0.0.6`, `@radix-ui/react-use-controllable-state@1.3.4`, `@radix-ui/react-primitive@2.2.4`

## 1.4.5

- Updated dependencies: `@radix-ui/react-use-size@1.1.8`

## 1.4.4

- Added `src` directory to published files for sourcemap support.
- Updated dependencies: `@radix-ui/react-compose-refs@1.1.7`, `@radix-ui/react-context@1.3.2`, `@radix-ui/react-primitive@2.2.3`, `@radix-ui/react-use-controllable-state@1.3.3`, `@radix-ui/react-use-is-hydrated@0.1.5`, `@radix-ui/react-use-size@1.1.7`, `@radix-ui/utils@0.0.5`

## 1.4.3

- Improved the performance of mounting `Checkbox`, `RadioGroup` and `Switch` outside of forms. The hidden form input is no longer mounted and immediately removed on client renders.
- Updated dependencies: `@radix-ui/utils@0.0.4`, `@radix-ui/react-use-controllable-state@1.3.2`, `@radix-ui/react-primitive@2.2.2`

## 1.4.2

- Updated dependencies: `@radix-ui/react-use-controllable-state@1.3.1`, `@radix-ui/primitive@1.2.1`, `@radix-ui/react-context@1.3.1`, `@radix-ui/react-compose-refs@1.1.6`, `@radix-ui/react-primitive@2.2.1`, `@radix-ui/react-use-size@1.1.6`

## 1.4.1

- Fixed a type regression where callback props that were previously declared as methods rejected handlers whose parameter is narrower than the prop's.

## 1.4.0

- Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag.
- Fixed bugs in form-nested control components where a user-driven change was treated as programmatic in some cases, preventing bubbled event handlers from being called.
- Updated dependencies: `@radix-ui/primitive@1.2.0`, `@radix-ui/react-context@1.3.0`, `@radix-ui/react-primitive@2.2.0`, `@radix-ui/react-use-controllable-state@1.3.0`

## 1.3.8

- Updated dependencies: `@radix-ui/react-use-size@1.1.5`, `@radix-ui/react-primitive@2.1.11`

## 1.3.7

- Reverted breaking changes that caused compatibility issues with React Server Components.
- Updated dependencies: `@radix-ui/react-compose-refs@1.1.5`, `@radix-ui/react-context@1.2.2`, `@radix-ui/react-primitive@2.1.10`, `@radix-ui/react-use-controllable-state@1.2.6`, `@radix-ui/react-use-size@1.1.4`

## 1.3.6

- Updated dependencies: `@radix-ui/react-primitive@2.1.9`

## 1.3.5

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.
- Updated dependencies: `@radix-ui/primitive@1.1.7`, `@radix-ui/react-compose-refs@1.1.4`, `@radix-ui/react-context@1.2.1`, `@radix-ui/react-primitive@2.1.8`, `@radix-ui/react-use-controllable-state@1.2.5`, `@radix-ui/react-use-size@1.1.3`

## 1.3.4

- Improved tree-shaking so bundlers can drop unused components. Component parts are now marked `/* @__PURE__ */` and use named render functions instead of `Component.displayName = ...` assignments, which previously prevented dead-code elimination with some bundlers.
- Fixed a bug where updating a `Checkbox`, `Switch`, or `RadioGroup` value programmatically (eg. a "select all" control) while inside a `<form>` would dispatch a `click` event from the hidden bubble input that propagated to ancestor `onClick` handlers.
- Updated dependencies: `@radix-ui/react-use-controllable-state@1.2.4`, `@radix-ui/primitive@1.1.6`, `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-context@1.2.0`, `@radix-ui/react-primitive@2.1.7`, `@radix-ui/react-use-size@1.1.2`

## 1.3.3

- Fixed a bug in form control components to ensure their values are updated when their associated form's is reset. This affects `RadioGroup`, `Slider`, `Select`, and `Switch`.
- Updated dependencies: `@radix-ui/primitive@1.1.5`, `@radix-ui/react-context@1.2.0`

## 1.3.2

- Updated dependencies: `@radix-ui/react-primitive@2.1.7`

## 1.3.1

- Updated dependencies: `@radix-ui/react-primitive@2.1.6`

## 1.3.0

- Added unstable `Provider`, `Trigger` and `BubbleInput` parts to Switch. These expose the previously internal composition (context provider, the interactive control, and the hidden form input) so consumers can directly access and recompose them. The `Switch` component continues to render them by default.
- Added repository.directory to all package.json files
- Updated dependencies: `@radix-ui/primitive@1.1.4`, `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-context@1.1.4`, `@radix-ui/react-primitive@2.1.5`, `@radix-ui/react-use-controllable-state@1.2.3`, `@radix-ui/react-use-previous@1.1.2`, `@radix-ui/react-use-size@1.1.2`

## 1.2.6

- Updated dependencies: `@radix-ui/primitive@1.1.3`, `@radix-ui/react-context@1.1.3`, `@radix-ui/react-primitive@2.1.4`

## 1.2.5

- Replace deprecated 'ElementRef' with 'ComponentRef' (#3426)
- Updated dependencies: `@radix-ui/react-primitive@2.1.3`

## 1.2.4

- Updated dependencies: `@radix-ui/react-primitive@2.1.2`

## 1.2.3

- Updated dependencies: `@radix-ui/react-primitive@2.1.1`

## 1.2.2

- Updated dependencies: `@radix-ui/react-use-controllable-state@1.2.2`

## 1.2.1

- Updated dependencies: `@radix-ui/react-use-controllable-state@1.2.1`

## 1.2.0

- All form controls with internal bubble inputs now use the Radix `Primitive` component by default. This will allow us to expose these components directly so users can better control this behavior in the future.
- Minor improvements to `useControllableState` to enhance performance, reduce surface area for bugs, and log warnings when misused (#3455)
- Updated dependencies: `@radix-ui/react-use-controllable-state@1.2.0`, `@radix-ui/react-primitive@2.1.0`
