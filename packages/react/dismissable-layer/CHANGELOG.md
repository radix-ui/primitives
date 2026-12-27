# @radix-ui/react-dismissable-layer

## 1.3.1

- Fixed outside touch and pen taps dismissing layers before the tap completes, which could reopen a `Select` when tapping its trigger.
- Updated dependencies: `@radix-ui/utils@0.0.8`, `@radix-ui/react-primitive@2.2.6`, `@radix-ui/react-use-callback-ref@1.1.9`, `@radix-ui/react-use-effect-event@0.0.9`

## 1.3.0

- Added `unstable_DismissableLayer.Provider` with an `onInertElementsAdded` handler. This allows consumers the ability to better manage how outside elements are handled when appended to the DOM from inside a modal layer. This is primarily useful for dealing with compatibility issues with third party libraries that inject elements into the DOM.
- Fixed layers not dismissing when focus moves outside after an outside touch is canceled.
- Fixed outside clicks not dismissing layers rendered into another window's document, such as a `window.open` popup.
- Fixed keyboard navigation, outside interactions, `aria-hidden` handling in nested shadow roots, and scrolling for components inside a shadow root.
- Fixed Escape being ignored when the top `DismissableLayer` registered after its last render.
- Updated dependencies: `@radix-ui/utils@0.0.7`, `@radix-ui/react-primitive@2.2.5`, `@radix-ui/react-use-callback-ref@1.1.8`, `@radix-ui/react-use-effect-event@0.0.8`

## 1.2.5

- Fixed `DismissableLayer` unexpectedly dismissing via `onFocusOutside` when returning to a browser tab or window while focus was already on an outside element.
- Fixed portal regression with nested layers inside a modal element when both open in the same update.
- Updated dependencies: `@radix-ui/utils@0.0.6`, `@radix-ui/react-primitive@2.2.4`

## 1.2.4

- Added `src` directory to published files for sourcemap support.
- Updated dependencies: `@radix-ui/react-compose-refs@1.1.7`, `@radix-ui/react-primitive@2.2.3`, `@radix-ui/react-use-callback-ref@1.1.7`, `@radix-ui/utils@0.0.5`, `@radix-ui/react-use-effect-event@0.0.7`

## 1.2.3

- Updated dependencies: `@radix-ui/utils@0.0.4`, `@radix-ui/react-primitive@2.2.2`

## 1.2.2

- Fixed a regression where a layer with `disableOutsidePointerEvents` could be un-clickable on the first frame it appears. While imperceptible to users, this can surface in tests forcing users to use timeout hacks.
- Moved to deferring outside interaction dispatch for programmatic clicks until React finishes the current passive effect commit.
- Updated dependencies: `@radix-ui/primitive@1.2.1`, `@radix-ui/react-compose-refs@1.1.6`, `@radix-ui/react-primitive@2.2.1`, `@radix-ui/react-use-callback-ref@1.1.6`, `@radix-ui/react-use-effect-event@0.0.6`

## 1.2.1

- Fixed a type regression where callback props that were previously declared as methods rejected handlers whose parameter is narrower than the prop's.

## 1.2.0

- Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag.
- Updated dependencies: `@radix-ui/primitive@1.2.0`, `@radix-ui/react-primitive@2.2.0`, `@radix-ui/react-use-callback-ref@1.1.5`

## 1.1.20

- Updated dependencies: `@radix-ui/react-primitive@2.1.11`

## 1.1.19

- Reverted breaking changes that caused compatibility issues with React Server Components.
- Updated dependencies: `@radix-ui/react-compose-refs@1.1.5`, `@radix-ui/react-primitive@2.1.10`, `@radix-ui/react-use-callback-ref@1.1.4`, `@radix-ui/react-use-effect-event@0.0.5`

## 1.1.18

- Updated dependencies: `@radix-ui/react-primitive@2.1.9`

## 1.1.17

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.
- Updated dependencies: `@radix-ui/primitive@1.1.7`, `@radix-ui/react-compose-refs@1.1.4`, `@radix-ui/react-primitive@2.1.8`, `@radix-ui/react-use-callback-ref@1.1.3`, `@radix-ui/react-use-effect-event@0.0.4`

## 1.1.16

- Improved tree-shaking so bundlers can drop unused components. Component parts are now marked `/* @__PURE__ */` and use named render functions instead of `Component.displayName = ...` assignments, which previously prevented dead-code elimination with some bundlers.
- Updated dependencies: `@radix-ui/primitive@1.1.6`, `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-primitive@2.1.7`, `@radix-ui/react-use-callback-ref@1.1.2`, `@radix-ui/react-use-effect-event@0.0.3`

## 1.1.15

- Fixed a bug causing background nested popovers to close all layers on outside click
- Fixed stale `onEscapeKeyDown`/`onDismiss` handlers on React 19.2. The escape key handling now stabilizes via `useCallbackRef` instead of the native `useEffectEvent`, which returns a stale closure inside `forwardRef` components on React 19.2.x.
- Fixed a regression in Dismissable Layer originating from a [bug in React's `useEffectEvent`](https://github.com/react/react/pull/34831).
- Updated dependencies: `@radix-ui/primitive@1.1.5`

## 1.1.14

- Fixed infinite re-render loop in React 19 caused by unstable composed ref callback references.

### Other updates

- Updated dependencies: `@radix-ui/react-primitive@2.1.7`

## 1.1.13

- Fixed Dismissable Layer so outside interactions stopped by extension UI overlays do not dismiss dialogs or popovers.
- Updated dependencies: `@radix-ui/react-primitive@2.1.6`

## 1.1.12

- Fixed a bug where iOS text selection and editing on HTML inputs within `react-dialog` were broken
- Fixed `pointer-events: none` being left on the `body` after closing when multiple overlapping modal layers
- Added repository.directory to all package.json files
- Updated dependencies: `@radix-ui/primitive@1.1.4`, `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-primitive@2.1.5`, `@radix-ui/react-use-callback-ref@1.1.2`, `@radix-ui/react-use-escape-keydown@1.1.2`

## 1.1.11

- Updated dependencies: `@radix-ui/primitive@1.1.3`, `@radix-ui/react-primitive@2.1.4`

## 1.1.10

- Replace deprecated 'ElementRef' with 'ComponentRef' (#3426)
- Updated dependencies: `@radix-ui/react-primitive@2.1.3`

## 1.1.9

- Updated dependencies: `@radix-ui/react-primitive@2.1.2`

## 1.1.8

- Updated dependencies: `@radix-ui/react-primitive@2.1.1`

## 1.1.7

- Updated dependencies: `@radix-ui/react-primitive@2.1.0`
