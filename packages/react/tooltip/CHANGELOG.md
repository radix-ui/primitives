# @radix-ui/react-tooltip

## 1.5.3

- Fixed a controlled `Tooltip` that stays closed after a request to open causing other tooltips to close or skip their open delay.
- Updated dependencies: `@radix-ui/utils@0.0.8`, `@radix-ui/react-dismissable-layer@1.3.1`, `@radix-ui/react-focus-scope@1.4.1`, `@radix-ui/react-popper@1.5.3`, `@radix-ui/react-portal@1.3.3`, `@radix-ui/react-presence@1.1.17`, `@radix-ui/react-slot@1.5.6`, `@radix-ui/react-use-controllable-state@1.3.6`, `@radix-ui/react-use-layout-effect@1.1.8`, `@radix-ui/react-primitive@2.2.6`, `@radix-ui/react-id@1.1.9`, `@radix-ui/react-visually-hidden@1.2.19`

## 1.5.2

- Fixed `Tooltip.Provider` leaving its skip-delay timer running after unmount.
- Fixed tooltip not closing when its trigger is scrolled in another window's document.
- Fixed document and window event handlers, focus guards, active element lookups, and computed styles in components rendered into another window or iframe.
- Fixed tooltip opening on its own when its trigger received focus from script after a pointer interaction.
- Fixed tooltip closing when focusing a trigger outside the viewport causes the page to scroll.
- Fixed tooltip staying open when the browser window lost focus with the pointer over its trigger.
- Fixed tooltip opening when switching back to the browser tab while its trigger was focused.
- Updated dependencies: `@radix-ui/react-focus-scope@1.4.0`, `@radix-ui/react-dismissable-layer@1.3.0`, `@radix-ui/react-portal@1.3.2`, `@radix-ui/react-slot@1.5.5`, `@radix-ui/react-use-layout-effect@1.1.7`, `@radix-ui/utils@0.0.7`, `@radix-ui/react-popper@1.5.2`, `@radix-ui/react-presence@1.1.16`, `@radix-ui/react-primitive@2.2.5`, `@radix-ui/react-id@1.1.8`, `@radix-ui/react-use-controllable-state@1.3.5`, `@radix-ui/react-visually-hidden@1.2.18`

## 1.5.1

- Updated dependencies: `@radix-ui/react-dismissable-layer@1.2.5`, `@radix-ui/react-focus-scope@1.3.5`, `@radix-ui/react-portal@1.3.1`, `@radix-ui/react-popper@1.5.1`, `@radix-ui/utils@0.0.6`, `@radix-ui/react-presence@1.1.15`, `@radix-ui/react-slot@1.5.4`, `@radix-ui/react-use-controllable-state@1.3.4`, `@radix-ui/react-primitive@2.2.4`, `@radix-ui/react-visually-hidden@1.2.17`

## 1.5.0

- Added a `collisionStrategy` prop to `Tooltip.Content`. Set it to `"shift"` to keep the content on its preferred side and shift it into view on collision instead of flipping it to the opposite side (the default `"flip"` behavior).
- Fixed a closed `Tooltip` re-rendering when its trigger mounts.
- Updated dependencies: `@radix-ui/react-portal@1.3.0`, `@radix-ui/react-popper@1.5.0`, `@radix-ui/react-presence@1.1.14`, `@radix-ui/react-id@1.1.7`

## 1.4.4

- Added `src` directory to published files for sourcemap support.
- Updated dependencies: `@radix-ui/react-compose-refs@1.1.7`, `@radix-ui/react-context@1.3.2`, `@radix-ui/react-dismissable-layer@1.2.4`, `@radix-ui/react-focus-scope@1.3.4`, `@radix-ui/react-id@1.1.6`, `@radix-ui/react-popper@1.4.3`, `@radix-ui/react-portal@1.2.3`, `@radix-ui/react-presence@1.1.13`, `@radix-ui/react-primitive@2.2.3`, `@radix-ui/react-slot@1.5.3`, `@radix-ui/react-use-controllable-state@1.3.3`, `@radix-ui/react-use-layout-effect@1.1.6`, `@radix-ui/react-visually-hidden@1.2.16`, `@radix-ui/utils@0.0.5`

## 1.4.3

- Updated dependencies: `@radix-ui/utils@0.0.4`, `@radix-ui/react-focus-scope@1.3.3`, `@radix-ui/react-dismissable-layer@1.2.3`, `@radix-ui/react-popper@1.4.2`, `@radix-ui/react-slot@1.5.2`, `@radix-ui/react-use-controllable-state@1.3.2`, `@radix-ui/react-primitive@2.2.2`, `@radix-ui/react-portal@1.2.2`, `@radix-ui/react-visually-hidden@1.2.15`

## 1.4.2

- Updated dependencies: `@radix-ui/react-dismissable-layer@1.2.2`, `@radix-ui/react-use-controllable-state@1.3.1`, `@radix-ui/primitive@1.2.1`, `@radix-ui/react-focus-scope@1.3.2`, `@radix-ui/react-context@1.3.1`, `@radix-ui/react-compose-refs@1.1.6`, `@radix-ui/react-id@1.1.5`, `@radix-ui/react-popper@1.4.1`, `@radix-ui/react-portal@1.2.1`, `@radix-ui/react-presence@1.1.12`, `@radix-ui/react-primitive@2.2.1`, `@radix-ui/react-slot@1.5.1`, `@radix-ui/react-use-layout-effect@1.1.5`, `@radix-ui/react-visually-hidden@1.2.14`

## 1.4.1

- Fixed a type regression where callback props that were previously declared as methods rejected handlers whose parameter is narrower than the prop's.
- Updated dependencies: `@radix-ui/react-dismissable-layer@1.2.1`, `@radix-ui/react-focus-scope@1.3.1`

## 1.4.0

- Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag.
- Fixed a bug where tabbing away from a focusable tooltip trigger nested in a modal popover moved focus to the popover's root instead of the next element in the popover.
- Updated dependencies: `@radix-ui/primitive@1.2.0`, `@radix-ui/react-context@1.3.0`, `@radix-ui/react-dismissable-layer@1.2.0`, `@radix-ui/react-focus-scope@1.3.0`, `@radix-ui/react-popper@1.4.0`, `@radix-ui/react-portal@1.2.0`, `@radix-ui/react-primitive@2.2.0`, `@radix-ui/react-slot@1.5.0`, `@radix-ui/react-use-controllable-state@1.3.0`, `@radix-ui/react-visually-hidden@1.2.13`

## 1.3.0

- Added support for multiple `aria-describedby` attributes.
- Updated dependencies: `@radix-ui/react-slot@1.4.0`, `@radix-ui/react-dismissable-layer@1.1.20`, `@radix-ui/react-visually-hidden@1.2.12`, `@radix-ui/react-primitive@2.1.11`, `@radix-ui/react-presence@1.1.11`, `@radix-ui/react-popper@1.3.8`, `@radix-ui/react-portal@1.1.18`

## 1.2.16

- Reverted breaking changes that caused compatibility issues with React Server Components.
- Updated dependencies: `@radix-ui/react-compose-refs@1.1.5`, `@radix-ui/react-context@1.2.2`, `@radix-ui/react-dismissable-layer@1.1.19`, `@radix-ui/react-id@1.1.4`, `@radix-ui/react-popper@1.3.7`, `@radix-ui/react-portal@1.1.17`, `@radix-ui/react-presence@1.1.10`, `@radix-ui/react-primitive@2.1.10`, `@radix-ui/react-slot@1.3.3`, `@radix-ui/react-use-controllable-state@1.2.6`, `@radix-ui/react-use-layout-effect@1.1.4`, `@radix-ui/react-visually-hidden@1.2.11`

## 1.2.15

- Updated dependencies: `@radix-ui/react-slot@1.3.2`, `@radix-ui/react-primitive@2.1.9`, `@radix-ui/react-dismissable-layer@1.1.18`, `@radix-ui/react-popper@1.3.6`, `@radix-ui/react-portal@1.1.16`, `@radix-ui/react-visually-hidden@1.2.10`

## 1.2.14

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.
- Updated dependencies: `@radix-ui/primitive@1.1.7`, `@radix-ui/react-compose-refs@1.1.4`, `@radix-ui/react-context@1.2.1`, `@radix-ui/react-dismissable-layer@1.1.17`, `@radix-ui/react-id@1.1.3`, `@radix-ui/react-popper@1.3.5`, `@radix-ui/react-portal@1.1.15`, `@radix-ui/react-presence@1.1.9`, `@radix-ui/react-primitive@2.1.8`, `@radix-ui/react-slot@1.3.1`, `@radix-ui/react-use-controllable-state@1.2.5`, `@radix-ui/react-use-layout-effect@1.1.3`, `@radix-ui/react-visually-hidden@1.2.9`

## 1.2.13

- Fixed a bug where `Tooltip.Content` children were mounted to the DOM twice.
- Improved tree-shaking so bundlers can drop unused components. Component parts are now marked `/* @__PURE__ */` and use named render functions instead of `Component.displayName = ...` assignments, which previously prevented dead-code elimination with some bundlers.
- Updated dependencies: `@radix-ui/react-popper@1.3.4`, `@radix-ui/react-dismissable-layer@1.1.16`, `@radix-ui/react-portal@1.1.14`, `@radix-ui/react-presence@1.1.8`, `@radix-ui/react-visually-hidden@1.2.8`, `@radix-ui/react-use-controllable-state@1.2.4`, `@radix-ui/primitive@1.1.6`, `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-context@1.2.0`, `@radix-ui/react-id@1.1.2`, `@radix-ui/react-primitive@2.1.7`, `@radix-ui/react-slot@1.3.0`, `@radix-ui/react-use-layout-effect@1.1.2`

## 1.2.12

- Updated dependencies: `@radix-ui/react-dismissable-layer@1.1.15`, `@radix-ui/primitive@1.1.5`, `@radix-ui/react-context@1.2.0`, `@radix-ui/react-presence@1.1.7`, `@radix-ui/react-popper@1.3.3`

## 1.2.11

- Updated dependencies: `@radix-ui/react-primitive@2.1.7`, `@radix-ui/react-dismissable-layer@1.1.14`, `@radix-ui/react-popper@1.3.2`, `@radix-ui/react-portal@1.1.13`, `@radix-ui/react-visually-hidden@1.2.7`

## 1.2.10

- Updated dependencies: `@radix-ui/react-slot@1.3.0`, `@radix-ui/react-popper@1.3.1`, `@radix-ui/react-dismissable-layer@1.1.13`, `@radix-ui/react-primitive@2.1.6`, `@radix-ui/react-portal@1.1.12`, `@radix-ui/react-visually-hidden@1.2.6`

## 1.2.9

- Fixed runtime error when event target is non-Node
- Fixed a Tooltip bug so that `skipDelayDuration={0}` works as expected. Previously, the open delay could still be skipped when moving between triggers.
- Added repository.directory to all package.json files
- Updated dependencies: `@radix-ui/react-presence@1.1.6`, `@radix-ui/react-popper@1.3.0`, `@radix-ui/react-slot@1.2.5`, `@radix-ui/react-dismissable-layer@1.1.12`, `@radix-ui/primitive@1.1.4`, `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-context@1.1.4`, `@radix-ui/react-id@1.1.2`, `@radix-ui/react-portal@1.1.11`, `@radix-ui/react-primitive@2.1.5`, `@radix-ui/react-use-controllable-state@1.2.3`, `@radix-ui/react-visually-hidden@1.2.5`

## 1.2.8

- Updated dependencies: `@radix-ui/react-presence@1.1.5`, `@radix-ui/react-slot@1.2.4`, `@radix-ui/react-popper@1.2.8`, `@radix-ui/primitive@1.1.3`, `@radix-ui/react-context@1.1.3`, `@radix-ui/react-primitive@2.1.4`, `@radix-ui/react-dismissable-layer@1.1.11`, `@radix-ui/react-portal@1.1.10`, `@radix-ui/react-visually-hidden@1.2.4`

## 1.2.7

- Replace deprecated 'ElementRef' with 'ComponentRef' (#3426)
- Updated dependencies: `@radix-ui/react-dismissable-layer@1.1.10`, `@radix-ui/react-visually-hidden@1.2.3`, `@radix-ui/react-popper@1.2.7`, `@radix-ui/react-portal@1.1.9`, `@radix-ui/react-slot@1.2.3`, `@radix-ui/react-primitive@2.1.3`

## 1.2.6

- Updated dependencies: `@radix-ui/react-slot@1.2.2`, `@radix-ui/react-primitive@2.1.2`, `@radix-ui/react-dismissable-layer@1.1.9`, `@radix-ui/react-popper@1.2.6`, `@radix-ui/react-portal@1.1.8`, `@radix-ui/react-visually-hidden@1.2.2`

## 1.2.5

- Updated dependencies: `@radix-ui/react-slot@1.2.1`, `@radix-ui/react-primitive@2.1.1`, `@radix-ui/react-dismissable-layer@1.1.8`, `@radix-ui/react-popper@1.2.5`, `@radix-ui/react-portal@1.1.7`, `@radix-ui/react-visually-hidden@1.2.1`

## 1.2.4

- Updated dependencies: `@radix-ui/react-presence@1.1.4`

## 1.2.3

- Updated dependencies: `@radix-ui/react-use-controllable-state@1.2.2`

## 1.2.2

- Updated dependencies: `@radix-ui/react-use-controllable-state@1.2.1`

## 1.2.1

- Minor improvements to `useControllableState` to enhance performance, reduce surface area for bugs, and log warnings when misused (#3455)
- Updated dependencies: `@radix-ui/react-use-controllable-state@1.2.0`, `@radix-ui/react-visually-hidden@1.2.0`, `@radix-ui/react-primitive@2.1.0`, `@radix-ui/react-dismissable-layer@1.1.7`, `@radix-ui/react-popper@1.2.4`, `@radix-ui/react-portal@1.1.6`
