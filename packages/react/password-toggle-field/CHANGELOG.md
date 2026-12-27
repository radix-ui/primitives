# @radix-ui/react-password-toggle-field

## 0.2.8

- Fixed `PasswordToggleField` hiding a visible password when its form's `reset` event is canceled.
- Updated dependencies: `@radix-ui/utils@0.0.8`, `@radix-ui/react-use-controllable-state@1.3.6`, `@radix-ui/react-primitive@2.2.6`, `@radix-ui/react-id@1.1.9`, `@radix-ui/react-use-effect-event@0.0.9`

## 0.2.7

- Fixed document and window event handlers, focus guards, active element lookups, and computed styles in components rendered into another window or iframe.
- Fixed `PasswordToggleField` instances sharing their internal focus state.
- Fixed keyboard navigation, outside interactions, `aria-hidden` handling in nested shadow roots, and scrolling for components inside a shadow root.
- Updated dependencies: `@radix-ui/utils@0.0.7`, `@radix-ui/react-primitive@2.2.5`, `@radix-ui/react-id@1.1.8`, `@radix-ui/react-use-controllable-state@1.3.5`, `@radix-ui/react-use-effect-event@0.0.8`

## 0.2.6

- Updated dependencies: `@radix-ui/utils@0.0.6`, `@radix-ui/react-use-controllable-state@1.3.4`, `@radix-ui/react-primitive@2.2.4`

## 0.2.5

- Fixed `PasswordToggleField.Toggle` rendering with the same `id` as the input.
- Updated dependencies: `@radix-ui/react-id@1.1.7`

## 0.2.4

- Updated dependencies: `@radix-ui/react-compose-refs@1.1.7`, `@radix-ui/react-context@1.3.2`, `@radix-ui/react-id@1.1.6`, `@radix-ui/react-primitive@2.2.3`, `@radix-ui/react-use-controllable-state@1.3.3`, `@radix-ui/react-use-is-hydrated@0.1.5`, `@radix-ui/utils@0.0.5`, `@radix-ui/react-use-effect-event@0.0.7`

## 0.2.3

- Updated dependencies: `@radix-ui/utils@0.0.4`, `@radix-ui/react-use-controllable-state@1.3.2`, `@radix-ui/react-primitive@2.2.2`

## 0.2.2

- Updated dependencies: `@radix-ui/react-use-controllable-state@1.3.1`, `@radix-ui/env-check@0.0.2`, `@radix-ui/primitive@1.2.1`, `@radix-ui/react-context@1.3.1`, `@radix-ui/react-compose-refs@1.1.6`, `@radix-ui/react-id@1.1.5`, `@radix-ui/react-primitive@2.2.1`, `@radix-ui/react-use-effect-event@0.0.6`, `@radix-ui/react-use-is-hydrated@0.1.4`

## 0.2.1

- Fixed a type regression where callback props that were previously declared as methods rejected handlers whose parameter is narrower than the prop's.

## 0.2.0

- Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag.
- Updated dependencies: `@radix-ui/primitive@1.2.0`, `@radix-ui/react-context@1.3.0`, `@radix-ui/react-primitive@2.2.0`, `@radix-ui/react-use-controllable-state@1.3.0`

## 0.1.12

- Updated dependencies: `@radix-ui/react-primitive@2.1.11`

## 0.1.11

- Reverted breaking changes that caused compatibility issues with React Server Components.
- Updated dependencies: `@radix-ui/react-compose-refs@1.1.5`, `@radix-ui/react-context@1.2.2`, `@radix-ui/react-id@1.1.4`, `@radix-ui/react-primitive@2.1.10`, `@radix-ui/react-use-controllable-state@1.2.6`, `@radix-ui/react-use-effect-event@0.0.5`, `@radix-ui/react-use-is-hydrated@0.1.3`

## 0.1.10

- Updated dependencies: `@radix-ui/react-primitive@2.1.9`

## 0.1.9

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.
- Updated dependencies: `@radix-ui/primitive@1.1.7`, `@radix-ui/react-compose-refs@1.1.4`, `@radix-ui/react-context@1.2.1`, `@radix-ui/react-id@1.1.3`, `@radix-ui/react-primitive@2.1.8`, `@radix-ui/react-use-controllable-state@1.2.5`, `@radix-ui/react-use-effect-event@0.0.4`, `@radix-ui/react-use-is-hydrated@0.1.2`

## 0.1.8

- Improved tree-shaking so bundlers can drop unused components. Component parts are now marked `/* @__PURE__ */` and use named render functions instead of `Component.displayName = ...` assignments, which previously prevented dead-code elimination with some bundlers.
- Fix dev-only checks with conditional exports to drop dev-warnings from production builds.
- Updated dependencies: `@radix-ui/react-use-controllable-state@1.2.4`, `@radix-ui/primitive@1.1.6`, `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-context@1.2.0`, `@radix-ui/react-id@1.1.2`, `@radix-ui/react-primitive@2.1.7`, `@radix-ui/react-use-effect-event@0.0.3`, `@radix-ui/react-use-is-hydrated@0.1.1`

## 0.1.7

- Updated dependencies: `@radix-ui/primitive@1.1.5`, `@radix-ui/react-context@1.2.0`

## 0.1.6

- Updated dependencies: `@radix-ui/react-primitive@2.1.7`

## 0.1.5

- Renamed misspelled `onVisiblityChange` prop to `onVisibilityChange`.
- Fixed prop type definitions to include `asChild` for all component parts.
- Updated dependencies: `@radix-ui/react-primitive@2.1.6`

## 0.1.4

- Added repository.directory to all package.json files
- Updated dependencies: `@radix-ui/primitive@1.1.4`, `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-context@1.1.4`, `@radix-ui/react-id@1.1.2`, `@radix-ui/react-primitive@2.1.5`, `@radix-ui/react-use-controllable-state@1.2.3`, `@radix-ui/react-use-effect-event@0.0.3`, `@radix-ui/react-use-is-hydrated@0.1.1`

## 0.1.3

- Updated dependencies: `@radix-ui/primitive@1.1.3`, `@radix-ui/react-context@1.1.3`, `@radix-ui/react-primitive@2.1.4`

## 0.1.2

- Updated dependencies: `@radix-ui/react-primitive@2.1.3`

## 0.1.1

- Updated dependencies: `@radix-ui/react-primitive@2.1.2`

## 0.1.0

### Introduce new Password Toggle Field primitive

This new primitive provides components for rendering a password input alongside a button to toggle its visibility. Aside from its primary functionality, it also includes:

- Returning focus to the input when toggling with a pointer
- Maintaining focus when toggling with keyboard or virtual navigation
- Resetting visibility to hidden after form submission to prevent accidental storage
- Implicit accessible labeling for icon-based toggle buttons

This API is currently unstable, and we hope you'll help us test it out! Import the primitive using the `unstable_` prefix.

```tsx
import { unstable_PasswordToggleField as PasswordToggleField } from 'radix-ui';

function FieldWithIconToggle() {
  return (
    <PasswordToggleField.Root>
      <PasswordToggleField.Input />
      <PasswordToggleField.Toggle>
        <PasswordToggleField.Icon visible={<EyeOpenIcon />} hidden={<EyeClosedIcon />} />
      </PasswordToggleField.Toggle>
    </PasswordToggleField.Root>
  );
}

function FieldWithTextToggle() {
  return (
    <PasswordToggleField.Root>
      <PasswordToggleField.Input />
      <PasswordToggleField.Toggle>
        <PasswordToggleField.Slot visible="Hide password" hidden="Show password" />
      </PasswordToggleField.Toggle>
    </PasswordToggleField.Root>
  );
}
```

### Other updates

- Updated dependencies: `@radix-ui/react-primitive@2.1.1`
