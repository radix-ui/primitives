# @radix-ui/react-select

## 2.5.3

- Fixed form controls resetting when the form's `reset` event is canceled.
- Fixed `Select` closing as soon as an outside press starts instead of when it is released, so the press can be canceled.
- Fixed outside touch and pen taps dismissing layers before the tap completes, which could reopen a `Select` when tapping its trigger.
- Reduced unnecessary re-renders of `Select` parts.
- Updated dependencies: `@radix-ui/utils@0.0.8`, `@radix-ui/react-collection@1.2.6`, `@radix-ui/react-dismissable-layer@1.3.1`, `@radix-ui/react-focus-guards@1.2.4`, `@radix-ui/react-focus-scope@1.4.1`, `@radix-ui/react-popper@1.5.3`, `@radix-ui/react-portal@1.3.3`, `@radix-ui/react-presence@1.1.17`, `@radix-ui/react-slot@1.5.6`, `@radix-ui/react-use-controllable-state@1.3.6`, `@radix-ui/react-use-layout-effect@1.1.8`, `@radix-ui/react-primitive@2.2.6`, `@radix-ui/react-id@1.1.9`, `@radix-ui/react-use-callback-ref@1.1.9`, `@radix-ui/react-visually-hidden@1.2.19`

## 2.5.2

- Fixed `Select` not resetting with its form when rendered into another window's document.
- Fixed item-aligned `Select.Content` ignoring CSS zoom outside of its shadow root when rendered into another window's document.
- Fixed `Select` not being treated as disabled inside a disabled `fieldset`.
- Fixed uncontrolled `Select` components resetting to a stale default on form reset.
- Fixed `Select` form value not matching its state after a reset.
- Fixed document and window event handlers, focus guards, active element lookups, and computed styles in components rendered into another window or iframe.
- Fixed `Select` hiding the active trigger from the accessibility tree before focus moves to its content element.
- Fixed `Select` losing its scroll position when scrolling away from either end of the list with the scroll buttons.
- Fixed keyboard navigation, outside interactions, `aria-hidden` handling in nested shadow roots, and scrolling for components inside a shadow root.
- Fixed item-aligned `Select.Content` not aligning with its trigger when CSS zoom is applied to the page.
- Updated dependencies: `@radix-ui/react-focus-scope@1.4.0`, `@radix-ui/react-dismissable-layer@1.3.0`, `@radix-ui/react-collection@1.2.5`, `@radix-ui/react-portal@1.3.2`, `@radix-ui/react-slot@1.5.5`, `@radix-ui/react-use-layout-effect@1.1.7`, `@radix-ui/utils@0.0.7`, `@radix-ui/react-focus-guards@1.2.3`, `@radix-ui/react-popper@1.5.2`, `@radix-ui/react-presence@1.1.16`, `@radix-ui/react-primitive@2.2.5`, `@radix-ui/react-id@1.1.8`, `@radix-ui/react-use-callback-ref@1.1.8`, `@radix-ui/react-use-controllable-state@1.3.5`, `@radix-ui/react-visually-hidden@1.2.18`

## 2.5.1

- Fixed portal regression with nested layers inside a modal element when both open in the same update.
- Fixed nested modal layers that open later into an external container being hidden from the accessibility tree.
- Updated dependencies: `@radix-ui/react-dismissable-layer@1.2.5`, `@radix-ui/react-focus-scope@1.3.5`, `@radix-ui/react-portal@1.3.1`, `@radix-ui/react-popper@1.5.1`, `@radix-ui/utils@0.0.6`, `@radix-ui/react-presence@1.1.15`, `@radix-ui/react-slot@1.5.4`, `@radix-ui/react-use-controllable-state@1.3.4`, `@radix-ui/react-collection@1.2.4`, `@radix-ui/react-primitive@2.2.4`, `@radix-ui/react-visually-hidden@1.2.17`

## 2.5.0

- Added a `collisionStrategy` prop to `Select.Content` (with `position="popper"`). Set it to `"shift"` to keep the content on its preferred side and shift it into view on collision instead of flipping it to the opposite side (the default `"flip"` behavior).
- Fixed `Select` items remaining selectable when the `Select` becomes disabled while open.
- Updated dependencies: `@radix-ui/react-portal@1.3.0`, `@radix-ui/react-popper@1.5.0`, `@radix-ui/react-presence@1.1.14`, `@radix-ui/react-id@1.1.7`

## 2.4.4

- Added `src` directory to published files for sourcemap support.
- Updated dependencies: `@radix-ui/react-collection@1.2.3`, `@radix-ui/react-compose-refs@1.1.7`, `@radix-ui/react-context@1.3.2`, `@radix-ui/react-direction@1.2.2`, `@radix-ui/react-dismissable-layer@1.2.4`, `@radix-ui/react-focus-guards@1.2.2`, `@radix-ui/react-focus-scope@1.3.4`, `@radix-ui/react-id@1.1.6`, `@radix-ui/react-popper@1.4.3`, `@radix-ui/react-portal@1.2.3`, `@radix-ui/react-presence@1.1.13`, `@radix-ui/react-primitive@2.2.3`, `@radix-ui/react-slot@1.5.3`, `@radix-ui/react-use-callback-ref@1.1.7`, `@radix-ui/react-use-controllable-state@1.3.3`, `@radix-ui/react-use-layout-effect@1.1.6`, `@radix-ui/react-visually-hidden@1.2.16`, `@radix-ui/utils@0.0.5`

## 2.4.3

- Updated dependencies: `@radix-ui/utils@0.0.4`, `@radix-ui/react-focus-scope@1.3.3`, `@radix-ui/react-dismissable-layer@1.2.3`, `@radix-ui/react-popper@1.4.2`, `@radix-ui/react-slot@1.5.2`, `@radix-ui/react-use-controllable-state@1.3.2`, `@radix-ui/react-collection@1.2.2`, `@radix-ui/react-primitive@2.2.2`, `@radix-ui/react-portal@1.2.2`, `@radix-ui/react-visually-hidden@1.2.15`

## 2.4.2

- Fixed React warning when composing `ScrollArea` inside `Select` due to conflicting inline `overflow` styles.
- Improved the performance of hiding content outside of modal components. Elements that are never rendered are no longer marked, and `<script>` elements no longer prevent their ancestors from being hidden.
- Replaced the `aria-hidden` dependency with an internal implementation. Behavior of modal components is unchanged.
- Updated dependencies: `@radix-ui/react-dismissable-layer@1.2.2`, `@radix-ui/react-use-controllable-state@1.3.1`, `@radix-ui/primitive@1.2.1`, `@radix-ui/react-focus-scope@1.3.2`, `@radix-ui/react-context@1.3.1`, `@radix-ui/number@1.1.4`, `@radix-ui/react-collection@1.2.1`, `@radix-ui/react-compose-refs@1.1.6`, `@radix-ui/react-direction@1.2.1`, `@radix-ui/react-focus-guards@1.2.1`, `@radix-ui/react-id@1.1.5`, `@radix-ui/react-popper@1.4.1`, `@radix-ui/react-portal@1.2.1`, `@radix-ui/react-presence@1.1.12`, `@radix-ui/react-primitive@2.2.1`, `@radix-ui/react-slot@1.5.1`, `@radix-ui/react-use-callback-ref@1.1.6`, `@radix-ui/react-use-layout-effect@1.1.5`, `@radix-ui/react-visually-hidden@1.2.14`

## 2.4.1

- Fixed a type regression where callback props that were previously declared as methods rejected handlers whose parameter is narrower than the prop's.
- Updated dependencies: `@radix-ui/react-dismissable-layer@1.2.1`, `@radix-ui/react-focus-scope@1.3.1`

## 2.4.0

- Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag.
- Fixed bugs in form-nested control components where a user-driven change was treated as programmatic in some cases, preventing bubbled event handlers from being called.
- Fixed content alignment when all items are disabled.
- Fixed a bug where updating a `Select` value programmatically while inside a `<form>` would dispatch a `click` event from the hidden bubble select that propagated to ancestor `onClick` handlers.
- Fixed a bug resulting from incorrect tree-shaking in SWC-minified code.
- Updated dependencies: `@radix-ui/react-collection@1.2.0`, `@radix-ui/primitive@1.2.0`, `@radix-ui/react-context@1.3.0`, `@radix-ui/react-direction@1.2.0`, `@radix-ui/react-dismissable-layer@1.2.0`, `@radix-ui/react-focus-guards@1.2.0`, `@radix-ui/react-focus-scope@1.3.0`, `@radix-ui/react-popper@1.4.0`, `@radix-ui/react-portal@1.2.0`, `@radix-ui/react-primitive@2.2.0`, `@radix-ui/react-slot@1.5.0`, `@radix-ui/react-use-controllable-state@1.3.0`, `@radix-ui/react-use-callback-ref@1.1.5`, `@radix-ui/react-visually-hidden@1.2.13`

## 2.3.8

- Fixed a bug where internal event handlers were still called on disabled `Select.Item` elements. Consumer-provided event handlers still run, but Radix's own selection logic no longer fires for disabled items.
- Updated dependencies: `@radix-ui/react-focus-scope@1.2.0`, `@radix-ui/react-slot@1.4.0`, `@radix-ui/react-dismissable-layer@1.1.20`, `@radix-ui/react-visually-hidden@1.2.12`, `@radix-ui/react-direction@1.1.5`, `@radix-ui/react-primitive@2.1.11`, `@radix-ui/react-presence@1.1.11`, `@radix-ui/react-popper@1.3.8`, `@radix-ui/react-portal@1.1.18`, `@radix-ui/react-collection@1.1.16`

## 2.3.7

- Reverted breaking changes that caused compatibility issues with React Server Components.
- Updated dependencies: `@radix-ui/react-collection@1.1.15`, `@radix-ui/react-compose-refs@1.1.5`, `@radix-ui/react-context@1.2.2`, `@radix-ui/react-direction@1.1.4`, `@radix-ui/react-dismissable-layer@1.1.19`, `@radix-ui/react-focus-guards@1.1.6`, `@radix-ui/react-focus-scope@1.1.16`, `@radix-ui/react-id@1.1.4`, `@radix-ui/react-popper@1.3.7`, `@radix-ui/react-portal@1.1.17`, `@radix-ui/react-presence@1.1.10`, `@radix-ui/react-primitive@2.1.10`, `@radix-ui/react-slot@1.3.3`, `@radix-ui/react-use-callback-ref@1.1.4`, `@radix-ui/react-use-controllable-state@1.2.6`, `@radix-ui/react-use-layout-effect@1.1.4`, `@radix-ui/react-use-previous@1.1.4`, `@radix-ui/react-visually-hidden@1.2.11`

## 2.3.6

- Updated dependencies: `@radix-ui/react-slot@1.3.2`, `@radix-ui/react-collection@1.1.14`, `@radix-ui/react-primitive@2.1.9`, `@radix-ui/react-dismissable-layer@1.1.18`, `@radix-ui/react-focus-scope@1.1.15`, `@radix-ui/react-popper@1.3.6`, `@radix-ui/react-portal@1.1.16`, `@radix-ui/react-visually-hidden@1.2.10`

## 2.3.5

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.
- Updated dependencies: `@radix-ui/number@1.1.3`, `@radix-ui/primitive@1.1.7`, `@radix-ui/react-collection@1.1.13`, `@radix-ui/react-compose-refs@1.1.4`, `@radix-ui/react-context@1.2.1`, `@radix-ui/react-direction@1.1.3`, `@radix-ui/react-dismissable-layer@1.1.17`, `@radix-ui/react-focus-guards@1.1.5`, `@radix-ui/react-focus-scope@1.1.14`, `@radix-ui/react-id@1.1.3`, `@radix-ui/react-popper@1.3.5`, `@radix-ui/react-portal@1.1.15`, `@radix-ui/react-presence@1.1.9`, `@radix-ui/react-primitive@2.1.8`, `@radix-ui/react-slot@1.3.1`, `@radix-ui/react-use-callback-ref@1.1.3`, `@radix-ui/react-use-controllable-state@1.2.5`, `@radix-ui/react-use-layout-effect@1.1.3`, `@radix-ui/react-use-previous@1.1.3`, `@radix-ui/react-visually-hidden@1.2.9`

## 2.3.4

- Improved tree-shaking so bundlers can drop unused components. Component parts are now marked `/* @__PURE__ */` and use named render functions instead of `Component.displayName = ...` assignments, which previously prevented dead-code elimination with some bundlers.
- Updated dependencies: `@radix-ui/react-popper@1.3.4`, `@radix-ui/react-dismissable-layer@1.1.16`, `@radix-ui/react-focus-scope@1.1.13`, `@radix-ui/react-portal@1.1.14`, `@radix-ui/react-presence@1.1.8`, `@radix-ui/react-visually-hidden@1.2.8`, `@radix-ui/react-use-controllable-state@1.2.4`, `@radix-ui/primitive@1.1.6`, `@radix-ui/number@1.1.2`, `@radix-ui/react-collection@1.1.12`, `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-context@1.2.0`, `@radix-ui/react-direction@1.1.2`, `@radix-ui/react-focus-guards@1.1.4`, `@radix-ui/react-id@1.1.2`, `@radix-ui/react-primitive@2.1.7`, `@radix-ui/react-slot@1.3.0`, `@radix-ui/react-use-callback-ref@1.1.2`, `@radix-ui/react-use-layout-effect@1.1.2`, `@radix-ui/react-use-previous@1.1.2`

## 2.3.3

- Fixed a bug in form control components to ensure their values are updated when their associated form's is reset. This affects `RadioGroup`, `Slider`, `Select`, and `Switch`.
- Fixed menu items, tab triggers, toolbar links, and select items intercepting `Space`/`Enter` keys that originate from focusable descendants.
- Updated dependencies: `@radix-ui/react-dismissable-layer@1.1.15`, `@radix-ui/primitive@1.1.5`, `@radix-ui/react-context@1.2.0`, `@radix-ui/react-focus-scope@1.1.12`, `@radix-ui/react-presence@1.1.7`, `@radix-ui/react-collection@1.1.12`, `@radix-ui/react-popper@1.3.3`

## 2.3.2

- Fixed infinite re-render loop in React 19 caused by unstable composed ref callback references.

### Other updates

- Updated dependencies: `@radix-ui/react-primitive@2.1.7`, `@radix-ui/react-dismissable-layer@1.1.14`, `@radix-ui/react-focus-scope@1.1.11`, `@radix-ui/react-popper@1.3.2`, `@radix-ui/react-collection@1.1.11`, `@radix-ui/react-portal@1.1.13`, `@radix-ui/react-visually-hidden@1.2.7`

## 2.3.1

- Allowed a `Select.Item` with an empty string value to act as a "clear" option. Selecting it resets the selection back to the placeholder, restoring the native `<select>` behavior for optional selects.
- Fixed a bug where typeahead search resulted in focusing an element that no longer exists.
- Updated dependencies: `@radix-ui/react-slot@1.3.0`, `@radix-ui/react-popper@1.3.1`, `@radix-ui/react-dismissable-layer@1.1.13`, `@radix-ui/react-primitive@2.1.6`, `@radix-ui/react-collection@1.1.10`, `@radix-ui/react-focus-scope@1.1.10`, `@radix-ui/react-portal@1.1.12`, `@radix-ui/react-visually-hidden@1.2.6`

## 2.3.0

- Added unstable `Provider` and `BubbleInput` parts to Select. `Select.unstable_Provider` sets up Select's context and state without implicitly rendering the hidden native `select`, and `Select.unstable_BubbleInput` exposes that previously internal native `select` so consumers can recompose it explicitly. `Select` continues to render both by default.
- Added support for presence-based exit animations in Select
- Fixed Select hidden input so it submits empty string when no value is selected
- Fixed placeholder rendering when a controlled Select is reset to an empty value
- Added missing `__selectScope` prop to `PopperContent` component
- Fixed `Select` closing unexpectedly after touch-scrolling its content when rendered inside an open shadow DOM
- Fixed a bug where iOS text selection and editing on HTML inputs within `react-dialog` were broken
- Fixed triggers referencing a non-existent element via `aria-controls` when their content is removed from the DOM (credit to [@dodomorandi](https://github.com/dodomorandi) for the [original PR](https://github.com/radix-ui/primitives/pull/3243))
- Fixed `SelectValue` logging invalid prop errors when used with both `asChild` and a placeholder
- Added repository.directory to all package.json files
- Updated dependencies: `@radix-ui/react-presence@1.1.6`, `@radix-ui/react-popper@1.3.0`, `@radix-ui/react-slot@1.2.5`, `@radix-ui/react-focus-guards@1.1.4`, `@radix-ui/react-dismissable-layer@1.1.12`, `@radix-ui/react-collection@1.1.9`, `@radix-ui/react-direction@1.1.2`, `@radix-ui/number@1.1.2`, `@radix-ui/primitive@1.1.4`, `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-context@1.1.4`, `@radix-ui/react-focus-scope@1.1.9`, `@radix-ui/react-id@1.1.2`, `@radix-ui/react-portal@1.1.11`, `@radix-ui/react-primitive@2.1.5`, `@radix-ui/react-use-callback-ref@1.1.2`, `@radix-ui/react-use-controllable-state@1.2.3`, `@radix-ui/react-use-layout-effect@1.1.2`, `@radix-ui/react-use-previous@1.1.2`, `@radix-ui/react-visually-hidden@1.2.5`

## 2.2.6

- Updated dependencies: `@radix-ui/react-slot@1.2.4`, `@radix-ui/react-popper@1.2.8`, `@radix-ui/react-focus-guards@1.1.3`, `@radix-ui/primitive@1.1.3`, `@radix-ui/react-context@1.1.3`, `@radix-ui/react-collection@1.1.8`, `@radix-ui/react-primitive@2.1.4`, `@radix-ui/react-dismissable-layer@1.1.11`, `@radix-ui/react-focus-scope@1.1.8`, `@radix-ui/react-portal@1.1.10`, `@radix-ui/react-visually-hidden@1.2.4`

## 2.2.5

- Replace deprecated 'ElementRef' with 'ComponentRef' (#3426)
- Updated dependencies: `@radix-ui/react-dismissable-layer@1.1.10`, `@radix-ui/react-visually-hidden@1.2.3`, `@radix-ui/react-focus-scope@1.1.7`, `@radix-ui/react-popper@1.2.7`, `@radix-ui/react-portal@1.1.9`, `@radix-ui/react-slot@1.2.3`, `@radix-ui/react-collection@1.1.7`, `@radix-ui/react-primitive@2.1.3`

## 2.2.4

- Updated dependencies: `@radix-ui/react-slot@1.2.2`, `@radix-ui/react-collection@1.1.6`, `@radix-ui/react-primitive@2.1.2`, `@radix-ui/react-dismissable-layer@1.1.9`, `@radix-ui/react-focus-scope@1.1.6`, `@radix-ui/react-popper@1.2.6`, `@radix-ui/react-portal@1.1.8`, `@radix-ui/react-visually-hidden@1.2.2`

## 2.2.3

- Updated dependencies: `@radix-ui/react-slot@1.2.1`, `@radix-ui/react-collection@1.1.5`, `@radix-ui/react-primitive@2.1.1`, `@radix-ui/react-dismissable-layer@1.1.8`, `@radix-ui/react-focus-scope@1.1.5`, `@radix-ui/react-popper@1.2.5`, `@radix-ui/react-portal@1.1.7`, `@radix-ui/react-visually-hidden@1.2.1`

## 2.2.2

- Updated dependencies: `@radix-ui/react-use-controllable-state@1.2.2`

## 2.2.1

- Updated dependencies: `@radix-ui/react-use-controllable-state@1.2.1`

## 2.2.0

- All form controls with internal bubble inputs now use the Radix `Primitive` component by default. This will allow us to expose these components directly so users can better control this behavior in the future.
- Minor improvements to `useControllableState` to enhance performance, reduce surface area for bugs, and log warnings when misused (#3455)
- Updated dependencies: `@radix-ui/react-collection@1.1.4`, `@radix-ui/react-use-controllable-state@1.2.0`, `@radix-ui/react-visually-hidden@1.2.0`, `@radix-ui/react-primitive@2.1.0`, `@radix-ui/react-dismissable-layer@1.1.7`, `@radix-ui/react-focus-scope@1.1.4`, `@radix-ui/react-popper@1.2.4`, `@radix-ui/react-portal@1.1.6`
