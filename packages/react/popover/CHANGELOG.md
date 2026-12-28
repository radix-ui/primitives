# @radix-ui/react-popover

## 1.5.1

- Updated dependencies: `@radix-ui/utils@0.0.8`, `@radix-ui/react-dismissable-layer@1.3.1`, `@radix-ui/react-focus-guards@1.2.4`, `@radix-ui/react-focus-scope@1.4.1`, `@radix-ui/react-popper@1.5.3`, `@radix-ui/react-portal@1.3.3`, `@radix-ui/react-presence@1.1.17`, `@radix-ui/react-slot@1.5.6`, `@radix-ui/react-use-controllable-state@1.3.6`, `@radix-ui/react-use-layout-effect@1.1.8`, `@radix-ui/react-primitive@2.2.6`, `@radix-ui/react-id@1.1.9`, `@radix-ui/react-visually-hidden@1.2.19`

## 1.5.0

- Added a `loopFocus` prop to `Popover.Content` to control what happens when tabbing past the edges of a non-modal popover.
  - `loopFocus={true}` (default): Tab wraps around inside the popover.
  - `loopFocus={false}`: Tab leaves the popover as if it directly followed the trigger in the tab order.
    - Tab from the trigger moves focus into the open popover
    - Tab from the last control moves focus to the next element after the trigger
    - Shift+Tab from the first control moves focus back to the trigger
- Fixed layers not dismissing when focus moves outside after an outside touch is canceled.
- Fixed `Tab` handling around native radio groups, which are now treated as a single tab stop. Previously `Tab` could leave a looping focus scope from a group at its edge. Focus also moves to the checked radio rather than the first one when a focus scope mounts.
- Fixed document and window event handlers, focus guards, active element lookups, and computed styles in components rendered into another window or iframe.
- Fixed a `Popover` not returning focus to its trigger when closed after it was reopened while animating out.
- Updated dependencies: `@radix-ui/react-focus-scope@1.4.0`, `@radix-ui/react-dismissable-layer@1.3.0`, `@radix-ui/react-portal@1.3.2`, `@radix-ui/react-slot@1.5.5`, `@radix-ui/react-use-layout-effect@1.1.7`, `@radix-ui/utils@0.0.7`, `@radix-ui/react-focus-guards@1.2.3`, `@radix-ui/react-popper@1.5.2`, `@radix-ui/react-presence@1.1.16`, `@radix-ui/react-primitive@2.2.5`, `@radix-ui/react-id@1.1.8`, `@radix-ui/react-use-controllable-state@1.3.5`, `@radix-ui/react-visually-hidden@1.2.18`

## 1.4.1

- Fixed portal regression with nested layers inside a modal element when both open in the same update.
- Fixed nested modal layers that open later into an external container being hidden from the accessibility tree.
- Updated dependencies: `@radix-ui/react-dismissable-layer@1.2.5`, `@radix-ui/react-focus-scope@1.3.5`, `@radix-ui/react-portal@1.3.1`, `@radix-ui/react-popper@1.5.1`, `@radix-ui/utils@0.0.6`, `@radix-ui/react-presence@1.1.15`, `@radix-ui/react-slot@1.5.4`, `@radix-ui/react-use-controllable-state@1.3.4`, `@radix-ui/react-primitive@2.2.4`

## 1.4.0

- Added a `collisionStrategy` prop to `Popover.Content`. Set it to `"shift"` to keep the content on its preferred side and shift it into view on collision instead of flipping it to the opposite side (the default `"flip"` behavior).
- Fixed a non-modal `Popover` mounting focus guards, which could move focus to an invisible, non-semantic element.
- Updated dependencies: `@radix-ui/react-portal@1.3.0`, `@radix-ui/react-popper@1.5.0`, `@radix-ui/react-presence@1.1.14`, `@radix-ui/react-id@1.1.7`

## 1.3.4

- Added `src` directory to published files for sourcemap support.
- Updated dependencies: `@radix-ui/react-compose-refs@1.1.7`, `@radix-ui/react-context@1.3.2`, `@radix-ui/react-dismissable-layer@1.2.4`, `@radix-ui/react-focus-guards@1.2.2`, `@radix-ui/react-focus-scope@1.3.4`, `@radix-ui/react-id@1.1.6`, `@radix-ui/react-popper@1.4.3`, `@radix-ui/react-portal@1.2.3`, `@radix-ui/react-presence@1.1.13`, `@radix-ui/react-primitive@2.2.3`, `@radix-ui/react-slot@1.5.3`, `@radix-ui/react-use-controllable-state@1.3.3`, `@radix-ui/react-use-layout-effect@1.1.6`, `@radix-ui/utils@0.0.5`

## 1.3.3

- Updated dependencies: `@radix-ui/utils@0.0.4`, `@radix-ui/react-focus-scope@1.3.3`, `@radix-ui/react-dismissable-layer@1.2.3`, `@radix-ui/react-popper@1.4.2`, `@radix-ui/react-slot@1.5.2`, `@radix-ui/react-use-controllable-state@1.3.2`, `@radix-ui/react-primitive@2.2.2`, `@radix-ui/react-portal@1.2.2`

## 1.3.2

- Improved the performance of hiding content outside of modal components. Elements that are never rendered are no longer marked, and `<script>` elements no longer prevent their ancestors from being hidden.
- Replaced the `aria-hidden` dependency with an internal implementation. Behavior of modal components is unchanged.
- Updated dependencies: `@radix-ui/react-dismissable-layer@1.2.2`, `@radix-ui/react-use-controllable-state@1.3.1`, `@radix-ui/primitive@1.2.1`, `@radix-ui/react-focus-scope@1.3.2`, `@radix-ui/react-context@1.3.1`, `@radix-ui/react-compose-refs@1.1.6`, `@radix-ui/react-focus-guards@1.2.1`, `@radix-ui/react-id@1.1.5`, `@radix-ui/react-popper@1.4.1`, `@radix-ui/react-portal@1.2.1`, `@radix-ui/react-presence@1.1.12`, `@radix-ui/react-primitive@2.2.1`, `@radix-ui/react-slot@1.5.1`, `@radix-ui/react-use-layout-effect@1.1.5`

## 1.3.1

- Fixed a type regression where callback props that were previously declared as methods rejected handlers whose parameter is narrower than the prop's.
- Updated dependencies: `@radix-ui/react-dismissable-layer@1.2.1`, `@radix-ui/react-focus-scope@1.3.1`

## 1.3.0

- Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag.
- Fixed `aria-controls` being set on `Popover.Trigger` while the popover is closed.
- Updated dependencies: `@radix-ui/primitive@1.2.0`, `@radix-ui/react-context@1.3.0`, `@radix-ui/react-dismissable-layer@1.2.0`, `@radix-ui/react-focus-guards@1.2.0`, `@radix-ui/react-focus-scope@1.3.0`, `@radix-ui/react-popper@1.4.0`, `@radix-ui/react-portal@1.2.0`, `@radix-ui/react-primitive@2.2.0`, `@radix-ui/react-slot@1.5.0`, `@radix-ui/react-use-controllable-state@1.3.0`

## 1.2.0

- Added `Popover.Title` and `Popover.Description` parts that provide accessible names and descriptions for popover content.
- Fixed nested, portalled layers being unusable inside a modal layer. A non-modal popover rendered inside a modal Dialog previously broke some user interactions because the modal layer's trapped `FocusScope` reclaimed focus, and its `RemoveScroll` only allowed scrolling within the modal content.
- Updated dependencies: `@radix-ui/react-focus-scope@1.2.0`, `@radix-ui/react-slot@1.4.0`, `@radix-ui/react-dismissable-layer@1.1.20`, `@radix-ui/react-primitive@2.1.11`, `@radix-ui/react-presence@1.1.11`, `@radix-ui/react-popper@1.3.8`, `@radix-ui/react-portal@1.1.18`

## 1.1.23

- Reverted breaking changes that caused compatibility issues with React Server Components.
- Updated dependencies: `@radix-ui/react-compose-refs@1.1.5`, `@radix-ui/react-context@1.2.2`, `@radix-ui/react-dismissable-layer@1.1.19`, `@radix-ui/react-focus-guards@1.1.6`, `@radix-ui/react-focus-scope@1.1.16`, `@radix-ui/react-id@1.1.4`, `@radix-ui/react-popper@1.3.7`, `@radix-ui/react-portal@1.1.17`, `@radix-ui/react-presence@1.1.10`, `@radix-ui/react-primitive@2.1.10`, `@radix-ui/react-slot@1.3.3`, `@radix-ui/react-use-controllable-state@1.2.6`

## 1.1.22

- Updated dependencies: `@radix-ui/react-slot@1.3.2`, `@radix-ui/react-primitive@2.1.9`, `@radix-ui/react-dismissable-layer@1.1.18`, `@radix-ui/react-focus-scope@1.1.15`, `@radix-ui/react-popper@1.3.6`, `@radix-ui/react-portal@1.1.16`

## 1.1.21

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.
- Updated dependencies: `@radix-ui/primitive@1.1.7`, `@radix-ui/react-compose-refs@1.1.4`, `@radix-ui/react-context@1.2.1`, `@radix-ui/react-dismissable-layer@1.1.17`, `@radix-ui/react-focus-guards@1.1.5`, `@radix-ui/react-focus-scope@1.1.14`, `@radix-ui/react-id@1.1.3`, `@radix-ui/react-popper@1.3.5`, `@radix-ui/react-portal@1.1.15`, `@radix-ui/react-presence@1.1.9`, `@radix-ui/react-primitive@2.1.8`, `@radix-ui/react-slot@1.3.1`, `@radix-ui/react-use-controllable-state@1.2.5`, `@radix-ui/react-use-layout-effect@1.1.3`

## 1.1.20

- Improved tree-shaking so bundlers can drop unused components. Component parts are now marked `/* @__PURE__ */` and use named render functions instead of `Component.displayName = ...` assignments, which previously prevented dead-code elimination with some bundlers.
- Updated dependencies: `@radix-ui/react-popper@1.3.4`, `@radix-ui/react-dismissable-layer@1.1.16`, `@radix-ui/react-focus-scope@1.1.13`, `@radix-ui/react-portal@1.1.14`, `@radix-ui/react-presence@1.1.8`, `@radix-ui/react-use-controllable-state@1.2.4`, `@radix-ui/primitive@1.1.6`, `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-context@1.2.0`, `@radix-ui/react-focus-guards@1.1.4`, `@radix-ui/react-id@1.1.2`, `@radix-ui/react-primitive@2.1.7`, `@radix-ui/react-slot@1.3.0`

## 1.1.19

- Updated dependencies: `@radix-ui/react-dismissable-layer@1.1.15`, `@radix-ui/primitive@1.1.5`, `@radix-ui/react-context@1.2.0`, `@radix-ui/react-focus-scope@1.1.12`, `@radix-ui/react-presence@1.1.7`, `@radix-ui/react-popper@1.3.3`

## 1.1.18

- Updated dependencies: `@radix-ui/react-primitive@2.1.7`, `@radix-ui/react-dismissable-layer@1.1.14`, `@radix-ui/react-focus-scope@1.1.11`, `@radix-ui/react-popper@1.3.2`, `@radix-ui/react-portal@1.1.13`

## 1.1.17

- Fixed Dismissable Layer so outside interactions stopped by extension UI overlays do not dismiss dialogs or popovers.
- Updated dependencies: `@radix-ui/react-slot@1.3.0`, `@radix-ui/react-popper@1.3.1`, `@radix-ui/react-dismissable-layer@1.1.13`, `@radix-ui/react-primitive@2.1.6`, `@radix-ui/react-focus-scope@1.1.10`, `@radix-ui/react-portal@1.1.12`

## 1.1.16

- Fixed a bug where iOS text selection and editing on HTML inputs within `react-dialog` were broken
- Fixed triggers referencing a non-existent element via `aria-controls` when their content is removed from the DOM (credit to [@dodomorandi](https://github.com/dodomorandi) for the [original PR](https://github.com/radix-ui/primitives/pull/3243))
- Added repository.directory to all package.json files
- Updated dependencies: `@radix-ui/react-presence@1.1.6`, `@radix-ui/react-popper@1.3.0`, `@radix-ui/react-slot@1.2.5`, `@radix-ui/react-focus-guards@1.1.4`, `@radix-ui/react-dismissable-layer@1.1.12`, `@radix-ui/primitive@1.1.4`, `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-context@1.1.4`, `@radix-ui/react-focus-scope@1.1.9`, `@radix-ui/react-id@1.1.2`, `@radix-ui/react-portal@1.1.11`, `@radix-ui/react-primitive@2.1.5`, `@radix-ui/react-use-controllable-state@1.2.3`

## 1.1.15

- Updated dependencies: `@radix-ui/react-presence@1.1.5`, `@radix-ui/react-slot@1.2.4`, `@radix-ui/react-popper@1.2.8`, `@radix-ui/react-focus-guards@1.1.3`, `@radix-ui/primitive@1.1.3`, `@radix-ui/react-context@1.1.3`, `@radix-ui/react-primitive@2.1.4`, `@radix-ui/react-dismissable-layer@1.1.11`, `@radix-ui/react-focus-scope@1.1.8`, `@radix-ui/react-portal@1.1.10`

## 1.1.14

- Replace deprecated 'ElementRef' with 'ComponentRef' (#3426)
- Updated dependencies: `@radix-ui/react-dismissable-layer@1.1.10`, `@radix-ui/react-focus-scope@1.1.7`, `@radix-ui/react-popper@1.2.7`, `@radix-ui/react-portal@1.1.9`, `@radix-ui/react-slot@1.2.3`, `@radix-ui/react-primitive@2.1.3`

## 1.1.13

- Updated dependencies: `@radix-ui/react-slot@1.2.2`, `@radix-ui/react-primitive@2.1.2`, `@radix-ui/react-dismissable-layer@1.1.9`, `@radix-ui/react-focus-scope@1.1.6`, `@radix-ui/react-popper@1.2.6`, `@radix-ui/react-portal@1.1.8`

## 1.1.12

- Updated dependencies: `@radix-ui/react-slot@1.2.1`, `@radix-ui/react-primitive@2.1.1`, `@radix-ui/react-dismissable-layer@1.1.8`, `@radix-ui/react-focus-scope@1.1.5`, `@radix-ui/react-popper@1.2.5`, `@radix-ui/react-portal@1.1.7`

## 1.1.11

- Updated dependencies: `@radix-ui/react-presence@1.1.4`

## 1.1.10

- Updated dependencies: `@radix-ui/react-use-controllable-state@1.2.2`

## 1.1.9

- Updated dependencies: `@radix-ui/react-use-controllable-state@1.2.1`

## 1.1.8

- Minor improvements to `useControllableState` to enhance performance, reduce surface area for bugs, and log warnings when misused (#3455)
- Updated dependencies: `@radix-ui/react-use-controllable-state@1.2.0`, `@radix-ui/react-primitive@2.1.0`, `@radix-ui/react-dismissable-layer@1.1.7`, `@radix-ui/react-focus-scope@1.1.4`, `@radix-ui/react-popper@1.2.4`, `@radix-ui/react-portal@1.1.6`
