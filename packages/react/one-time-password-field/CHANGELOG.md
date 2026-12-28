# @radix-ui/react-one-time-password-field

## 0.3.1

- Fixed `OneTimePasswordField` resetting when its form's `reset` event is canceled.
- Fixed disabled `OneTimePasswordField` values being included in submitted `FormData`.
- Fixed `OneTimePasswordField` clearing its value when nothing in the pasted text is valid.
- Fixed `OneTimePasswordField.HiddenInput` not receiving the `form` attribute from `OneTimePasswordField.Root`.
- Fixed `OneTimePasswordField` treating keyboard shortcuts like Ctrl+V and Cmd+V as typed characters.
- Fixed read-only `OneTimePasswordField` values changing when pasting, typing, or clearing.
- Updated dependencies: `@radix-ui/utils@0.0.8`, `@radix-ui/react-collection@1.2.6`, `@radix-ui/react-roving-focus@1.3.1`, `@radix-ui/react-use-controllable-state@1.3.6`, `@radix-ui/react-use-layout-effect@1.1.8`, `@radix-ui/react-primitive@2.2.6`, `@radix-ui/react-use-callback-ref@1.1.9`, `@radix-ui/react-use-effect-event@0.0.9`

## 0.3.0

- **Breaking:** `OneTimePasswordField.Root` now forwards `autoFocus` to its rendered element. To auto-focus the field itself, pass `autoFocus` to the first `OneTimePasswordField.Input` instead.

  ```tsx
  <OneTimePasswordField.Root>
    <OneTimePasswordField.Input autoFocus />
    <OneTimePasswordField.Input />
    <OneTimePasswordField.Input />
  </OneTimePasswordField.Root>
  ```

  Previously `autoFocus` was documented as part of the `Root` API, but it was never passed to a rendered input element so it was effectively a no-op.

- Added new data attributes to `OneTimePasswordField` parts. Each part has an identifier that can be used to query a specific element in the DOM.
  - `data-radix-one-time-password-field-<root | input | hidden-input>`

  > [!NOTE]
  > The `data-radix-otp-input` attribute is deprecated and will be removed in the
  > next major version. Use `data-radix-one-time-password-field-input` instead.

- Fixed `OneTimePasswordField` not being treated as disabled inside a disabled `fieldset`.
- Changed `OneTimePasswordField` to reset to its current `defaultValue` on form reset, like a native input, instead of clearing. A controlled field resets to the value it was first rendered with.
- Fixed document and window event handlers, focus guards, active element lookups, and computed styles in components rendered into another window or iframe.
- Fixed arrow key navigation landing on the wrong item inside an open shadow root.
- Fixed keyboard navigation, outside interactions, `aria-hidden` handling in nested shadow roots, and scrolling for components inside a shadow root.
- Updated dependencies: `@radix-ui/react-collection@1.2.5`, `@radix-ui/react-roving-focus@1.3.0`, `@radix-ui/react-use-layout-effect@1.1.7`, `@radix-ui/utils@0.0.7`, `@radix-ui/react-primitive@2.2.5`, `@radix-ui/react-use-callback-ref@1.1.8`, `@radix-ui/react-use-controllable-state@1.3.5`, `@radix-ui/react-use-effect-event@0.0.8`

## 0.2.6

- Updated dependencies: `@radix-ui/utils@0.0.6`, `@radix-ui/react-roving-focus@1.2.6`, `@radix-ui/react-use-controllable-state@1.3.4`, `@radix-ui/react-collection@1.2.4`, `@radix-ui/react-primitive@2.2.4`

## 0.2.5

- Updated dependencies: `@radix-ui/react-roving-focus@1.2.5`

## 0.2.4

- Updated dependencies: `@radix-ui/react-collection@1.2.3`, `@radix-ui/react-compose-refs@1.1.7`, `@radix-ui/react-context@1.3.2`, `@radix-ui/react-direction@1.2.2`, `@radix-ui/react-primitive@2.2.3`, `@radix-ui/react-roving-focus@1.2.4`, `@radix-ui/react-use-controllable-state@1.3.3`, `@radix-ui/react-use-is-hydrated@0.1.5`, `@radix-ui/react-use-layout-effect@1.1.6`, `@radix-ui/utils@0.0.5`, `@radix-ui/react-use-effect-event@0.0.7`

## 0.2.3

- Updated dependencies: `@radix-ui/utils@0.0.4`, `@radix-ui/react-roving-focus@1.2.3`, `@radix-ui/react-use-controllable-state@1.3.2`, `@radix-ui/react-collection@1.2.2`, `@radix-ui/react-primitive@2.2.2`

## 0.2.2

- Updated dependencies: `@radix-ui/react-use-controllable-state@1.3.1`, `@radix-ui/primitive@1.2.1`, `@radix-ui/react-context@1.3.1`, `@radix-ui/number@1.1.4`, `@radix-ui/react-collection@1.2.1`, `@radix-ui/react-compose-refs@1.1.6`, `@radix-ui/react-direction@1.2.1`, `@radix-ui/react-primitive@2.2.1`, `@radix-ui/react-roving-focus@1.2.2`, `@radix-ui/react-use-effect-event@0.0.6`, `@radix-ui/react-use-is-hydrated@0.1.4`, `@radix-ui/react-use-layout-effect@1.1.5`

## 0.2.1

- Fixed a type regression where callback props that were previously declared as methods rejected handlers whose parameter is narrower than the prop's.
- Updated dependencies: `@radix-ui/react-roving-focus@1.2.1`

## 0.2.0

- Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag.
- Updated dependencies: `@radix-ui/react-collection@1.2.0`, `@radix-ui/primitive@1.2.0`, `@radix-ui/react-context@1.3.0`, `@radix-ui/react-direction@1.2.0`, `@radix-ui/react-primitive@2.2.0`, `@radix-ui/react-roving-focus@1.2.0`, `@radix-ui/react-use-controllable-state@1.3.0`

## 0.1.17

- Updated dependencies: `@radix-ui/react-roving-focus@1.1.20`, `@radix-ui/react-direction@1.1.5`, `@radix-ui/react-primitive@2.1.11`, `@radix-ui/react-collection@1.1.16`

## 0.1.16

- Reverted breaking changes that caused compatibility issues with React Server Components.
- Updated dependencies: `@radix-ui/react-collection@1.1.15`, `@radix-ui/react-compose-refs@1.1.5`, `@radix-ui/react-context@1.2.2`, `@radix-ui/react-direction@1.1.4`, `@radix-ui/react-primitive@2.1.10`, `@radix-ui/react-roving-focus@1.1.19`, `@radix-ui/react-use-controllable-state@1.2.6`, `@radix-ui/react-use-effect-event@0.0.5`, `@radix-ui/react-use-is-hydrated@0.1.3`, `@radix-ui/react-use-layout-effect@1.1.4`

## 0.1.15

- Updated dependencies: `@radix-ui/react-collection@1.1.14`, `@radix-ui/react-primitive@2.1.9`, `@radix-ui/react-roving-focus@1.1.18`

## 0.1.14

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.
- Updated dependencies: `@radix-ui/number@1.1.3`, `@radix-ui/primitive@1.1.7`, `@radix-ui/react-collection@1.1.13`, `@radix-ui/react-compose-refs@1.1.4`, `@radix-ui/react-context@1.2.1`, `@radix-ui/react-direction@1.1.3`, `@radix-ui/react-primitive@2.1.8`, `@radix-ui/react-roving-focus@1.1.17`, `@radix-ui/react-use-controllable-state@1.2.5`, `@radix-ui/react-use-effect-event@0.0.4`, `@radix-ui/react-use-is-hydrated@0.1.2`, `@radix-ui/react-use-layout-effect@1.1.3`

## 0.1.13

- Improved tree-shaking so bundlers can drop unused components. Component parts are now marked `/* @__PURE__ */` and use named render functions instead of `Component.displayName = ...` assignments, which previously prevented dead-code elimination with some bundlers.
- Updated dependencies: `@radix-ui/react-roving-focus@1.1.16`, `@radix-ui/react-use-controllable-state@1.2.4`, `@radix-ui/primitive@1.1.6`, `@radix-ui/number@1.1.2`, `@radix-ui/react-collection@1.1.12`, `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-context@1.2.0`, `@radix-ui/react-direction@1.1.2`, `@radix-ui/react-primitive@2.1.7`, `@radix-ui/react-use-effect-event@0.0.3`, `@radix-ui/react-use-is-hydrated@0.1.1`, `@radix-ui/react-use-layout-effect@1.1.2`

## 0.1.12

- Updated dependencies: `@radix-ui/primitive@1.1.5`, `@radix-ui/react-context@1.2.0`, `@radix-ui/react-roving-focus@1.1.15`, `@radix-ui/react-collection@1.1.12`

## 0.1.11

- Updated dependencies: `@radix-ui/react-primitive@2.1.7`, `@radix-ui/react-collection@1.1.11`, `@radix-ui/react-roving-focus@1.1.14`

## 0.1.10

- Updated dependencies: `@radix-ui/react-primitive@2.1.6`, `@radix-ui/react-collection@1.1.10`, `@radix-ui/react-roving-focus@1.1.13`

## 0.1.9

- Fixed OTP field dispatch using stale value/collection state in React 19.2+.
- Truncate pasted values that exceed the field length
- Added repository.directory to all package.json files
- Fixed pasting into One-Time Password Field in environments that do not support the legacy `"Text"` clipboard format by reading the pasted value as `"text/plain"`
- Updated dependencies: `@radix-ui/react-collection@1.1.9`, `@radix-ui/react-direction@1.1.2`, `@radix-ui/number@1.1.2`, `@radix-ui/primitive@1.1.4`, `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-context@1.1.4`, `@radix-ui/react-primitive@2.1.5`, `@radix-ui/react-roving-focus@1.1.12`, `@radix-ui/react-use-controllable-state@1.2.3`, `@radix-ui/react-use-effect-event@0.0.3`, `@radix-ui/react-use-is-hydrated@0.1.1`, `@radix-ui/react-use-layout-effect@1.1.2`

## 0.1.8

- Fixed a bug so that all input elements are disabled when the `Root` component is disabled
- Fixed a bug with iOS Chrome autocomplete (#3641)
- Updated dependencies: `@radix-ui/primitive@1.1.3`, `@radix-ui/react-context@1.1.3`, `@radix-ui/react-collection@1.1.8`, `@radix-ui/react-primitive@2.1.4`, `@radix-ui/react-roving-focus@1.1.11`

## 0.1.7

- Updated dependencies: `@radix-ui/react-roving-focus@1.1.10`, `@radix-ui/react-collection@1.1.7`, `@radix-ui/react-primitive@2.1.3`

## 0.1.6

- Updated dependencies: `@radix-ui/react-collection@1.1.6`, `@radix-ui/react-primitive@2.1.2`, `@radix-ui/react-roving-focus@1.1.9`

## 0.1.5

- Update default input type to `text` and pass to the underlying input element ([#3510](https://github.com/radix-ui/primitives/pull/3510))
- Updated dependencies: `@radix-ui/react-collection@1.1.5`, `@radix-ui/react-primitive@2.1.1`, `@radix-ui/react-roving-focus@1.1.8`

## 0.1.4

- Updated dependencies: `@radix-ui/react-use-is-hydrated@0.1.0`

## 0.1.3

- Fix hydration mismatch error in `OneTimePasswordField` and add opt-in `index` prop
- Updated dependencies: `@radix-ui/react-roving-focus@1.1.7`

## 0.1.2

- Updated dependencies: `@radix-ui/react-use-effect-event@0.0.2`, `@radix-ui/react-use-controllable-state@1.2.2`, `@radix-ui/react-roving-focus@1.1.6`

## 0.1.1

- Updated dependencies: `@radix-ui/react-use-effect-event@0.0.1`, `@radix-ui/react-use-controllable-state@1.2.1`, `@radix-ui/react-roving-focus@1.1.5`

## 0.1.0

### Introduce new One Time Password Field primitive

This new primitive is designed to implement the common design pattern for one-time password fields displayed as separate input fields for each character. This UI is deceptively complex to implement so that interactions follow user expectations. The new primitive handles all of this complexity for you, including:

- Keyboard navigation mimicking the behavior of a single input field
- Overriding values on paste
- Password manager autofill support
- Input validation for numeric and alphanumeric values
- Auto-submit on completion
- Focus management
- Hidden input to provide a single value to form data

### Other updates

- Updated dependencies: `@radix-ui/react-collection@1.1.4`, `@radix-ui/react-use-controllable-state@1.2.0`, `@radix-ui/react-roving-focus@1.1.4`, `@radix-ui/react-primitive@2.1.0`
