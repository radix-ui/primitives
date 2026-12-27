# @radix-ui/react-slider

## 1.7.3

- Fixed form controls resetting when the form's `reset` event is canceled.
- Fixed disabled `Slider` values being included in submitted `FormData`.
- Fixed `Slider` continuing to follow the pointer after the main mouse button is released while another button is still pressed.
- Fixed `Slider` values changing when pressing it with the right or middle mouse button.
- Updated dependencies: `@radix-ui/utils@0.0.8`, `@radix-ui/react-collection@1.2.6`, `@radix-ui/react-use-controllable-state@1.3.6`, `@radix-ui/react-use-layout-effect@1.1.8`, `@radix-ui/react-primitive@2.2.6`, `@radix-ui/react-use-callback-ref@1.1.9`, `@radix-ui/react-use-size@1.1.10`

## 1.7.2

- Fixed `Slider` not resetting with its form when rendered into another window's document.
- Fixed `Slider` not being treated as disabled inside a disabled `fieldset`.
- Fixed uncontrolled `Slider` components resetting to a stale default on form reset.
- Fixed `Slider` form values not matching their state after a reset.
- Fixed document and window event handlers, focus guards, active element lookups, and computed styles in components rendered into another window or iframe.
- Fixed arrow keys skipping the next step when a `Slider` value has more decimal places than its `min` and `step`.
- Updated dependencies: `@radix-ui/react-collection@1.2.5`, `@radix-ui/react-use-layout-effect@1.1.7`, `@radix-ui/utils@0.0.7`, `@radix-ui/react-primitive@2.2.5`, `@radix-ui/react-use-callback-ref@1.1.8`, `@radix-ui/react-use-controllable-state@1.3.5`, `@radix-ui/react-use-size@1.1.9`

## 1.7.1

- Updated dependencies: `@radix-ui/utils@0.0.6`, `@radix-ui/react-use-controllable-state@1.3.4`, `@radix-ui/react-collection@1.2.4`, `@radix-ui/react-primitive@2.2.4`

## 1.7.0

- Added a `thumbAlignment` prop to `Slider.Root`.
  - `"edge-proportional"`: Stops thumbs at the slider's edges, keeping them within its bounds. The value is proportional to the pointer's position along the slider, so a dragged thumb moves slightly less than the pointer. This is the default and matches existing behavior.
  - `"edge"`: Stops thumbs at the slider's edges like `"edge-proportional"`, while keeping the point where a thumb was grabbed under the pointer as it is dragged.
  - `"center"`: Centers thumbs on the slider's edges at the minimum and maximum values, letting them extend past the edges.
- Added an `origin` prop to `Slider.Range`. With a single thumb, the range fills from `origin` to the thumb instead of from `min`, which suits sliders centered on a value such as `0`.
- Fixed `Home` and `End` moving the first or last thumb instead of the focused thumb in sliders with multiple thumbs.
- Fixed focus jumping to a different thumb when the thumb being moved reaches another thumb's value.
- Fixed values being rounded off the step grid when `min` has more decimal places than `step`.
- Fixed `onValueCommit` being called before `onValueChange` for keyboard interactions. Each key press now calls `onValueChange` and then `onValueCommit`, matching pointer interactions.
- Fixed `minStepsBetweenThumbs` producing floating-point values or blocking valid steps when using a fractional step.
- Fixed focus moving to a `Slider` thumb after a form reset.
- Fixed pointer presses on the track not moving stacked thumbs when `preserveThumbOrder` is enabled.
- Fixed pressing an element inside `Slider.Thumb` moving the thumb as if the track was pressed.
- Fixed touch drags on a `Slider` stopping after the first move in some browsers. `Slider.Root` now sets `touch-action: none` by default for non-disabled sliders.
- Fixed `onValueCommit` being called during render for keyboard interactions in uncontrolled sliders, which caused a React warning and could call it twice in Strict Mode.
- Fixed `onValueCommit` not being called when a slider drag ended after a touch was cancelled.
- Updated dependencies: `@radix-ui/react-use-size@1.1.8`

## 1.6.4

- Added `src` directory to published files for sourcemap support.
- Updated dependencies: `@radix-ui/react-collection@1.2.3`, `@radix-ui/react-compose-refs@1.1.7`, `@radix-ui/react-context@1.3.2`, `@radix-ui/react-direction@1.2.2`, `@radix-ui/react-primitive@2.2.3`, `@radix-ui/react-use-controllable-state@1.3.3`, `@radix-ui/react-use-layout-effect@1.1.6`, `@radix-ui/react-use-size@1.1.7`, `@radix-ui/utils@0.0.5`

## 1.6.3

- Updated dependencies: `@radix-ui/utils@0.0.4`, `@radix-ui/react-use-controllable-state@1.3.2`, `@radix-ui/react-collection@1.2.2`, `@radix-ui/react-primitive@2.2.2`

## 1.6.2

- Removed `aria-disabled` attribute for enabled slider elements.
- Updated dependencies: `@radix-ui/react-use-controllable-state@1.3.1`, `@radix-ui/primitive@1.2.1`, `@radix-ui/react-context@1.3.1`, `@radix-ui/number@1.1.4`, `@radix-ui/react-collection@1.2.1`, `@radix-ui/react-compose-refs@1.1.6`, `@radix-ui/react-direction@1.2.1`, `@radix-ui/react-primitive@2.2.1`, `@radix-ui/react-use-layout-effect@1.1.5`, `@radix-ui/react-use-size@1.1.6`

## 1.6.1

- Fixed a type regression where callback props that were previously declared as methods rejected handlers whose parameter is narrower than the prop's.

## 1.6.0

- Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag.
- Fixed bugs in form-nested control components where a user-driven change was treated as programmatic in some cases, preventing bubbled event handlers from being called.
- Fixed a bug where updating a `Slider` value programmatically inside a `<form>` would dispatch an `input` event that propagated to ancestor `onInput` handlers.
- Updated dependencies: `@radix-ui/react-collection@1.2.0`, `@radix-ui/primitive@1.2.0`, `@radix-ui/react-context@1.3.0`, `@radix-ui/react-direction@1.2.0`, `@radix-ui/react-primitive@2.2.0`, `@radix-ui/react-use-controllable-state@1.3.0`

## 1.5.0

- Added a `preserveThumbOrder` prop to `Slider` that prevents thumbs from crossing over one another. When enabled, each thumb is constrained to the values of its neighbors instead of swapping positions when dragged past them.
- Updated dependencies: `@radix-ui/react-use-size@1.1.5`, `@radix-ui/react-direction@1.1.5`, `@radix-ui/react-primitive@2.1.11`, `@radix-ui/react-collection@1.1.16`

## 1.4.7

- Reverted breaking changes that caused compatibility issues with React Server Components.
- Updated dependencies: `@radix-ui/react-collection@1.1.15`, `@radix-ui/react-compose-refs@1.1.5`, `@radix-ui/react-context@1.2.2`, `@radix-ui/react-direction@1.1.4`, `@radix-ui/react-primitive@2.1.10`, `@radix-ui/react-use-controllable-state@1.2.6`, `@radix-ui/react-use-layout-effect@1.1.4`, `@radix-ui/react-use-previous@1.1.4`, `@radix-ui/react-use-size@1.1.4`

## 1.4.6

- Updated dependencies: `@radix-ui/react-collection@1.1.14`, `@radix-ui/react-primitive@2.1.9`

## 1.4.5

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.
- Updated dependencies: `@radix-ui/number@1.1.3`, `@radix-ui/primitive@1.1.7`, `@radix-ui/react-collection@1.1.13`, `@radix-ui/react-compose-refs@1.1.4`, `@radix-ui/react-context@1.2.1`, `@radix-ui/react-direction@1.1.3`, `@radix-ui/react-primitive@2.1.8`, `@radix-ui/react-use-controllable-state@1.2.5`, `@radix-ui/react-use-layout-effect@1.1.3`, `@radix-ui/react-use-previous@1.1.3`, `@radix-ui/react-use-size@1.1.3`

## 1.4.4

- Fixed a bug where `onValueCommit` was not called when a slider thumb was dragged across another thumb.
- Improved tree-shaking so bundlers can drop unused components. Component parts are now marked `/* @__PURE__ */` and use named render functions instead of `Component.displayName = ...` assignments, which previously prevented dead-code elimination with some bundlers.
- Updated dependencies: `@radix-ui/react-use-controllable-state@1.2.4`, `@radix-ui/primitive@1.1.6`, `@radix-ui/number@1.1.2`, `@radix-ui/react-collection@1.1.12`, `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-context@1.2.0`, `@radix-ui/react-direction@1.1.2`, `@radix-ui/react-primitive@2.1.7`, `@radix-ui/react-use-layout-effect@1.1.2`, `@radix-ui/react-use-previous@1.1.2`, `@radix-ui/react-use-size@1.1.2`

## 1.4.3

- Fixed a bug in form control components to ensure their values are updated when their associated form's is reset. This affects `RadioGroup`, `Slider`, `Select`, and `Switch`.
- Fixed keyboard stepping skipping a valid value when the current value is off the step grid (eg, a `defaultValue` that isn't a multiple of `step` from `min`). Stepping now snaps to the next step-aligned value in the direction of travel, matching native `<input type="range">` behavior.
- Updated dependencies: `@radix-ui/primitive@1.1.5`, `@radix-ui/react-context@1.2.0`, `@radix-ui/react-collection@1.1.12`

## 1.4.2

- Fixed infinite re-render loop in React 19 caused by unstable composed ref callback references.

### Other updates

- Updated dependencies: `@radix-ui/react-primitive@2.1.7`, `@radix-ui/react-collection@1.1.11`

## 1.4.1

- Fixed `Duplicate index signature` errors that surfaced when consuming multiple packages together.
- Updated dependencies: `@radix-ui/react-primitive@2.1.6`, `@radix-ui/react-collection@1.1.10`

## 1.4.0

- Added unstable `ThumbProvider`, `ThumbTrigger`, and `BubbleInput` parts to Slider. `SliderThumb` was previously a single component that implicitly rendered a hidden native input for form submission. It is now composed from these new parts, which are exposed so consumers can decouple the bubble input from the thumb (for example, to render or customize it independently) instead of relying on `SliderThumb` to render it implicitly. `SliderThumb` continues to render all three by default, so existing usage is unaffected.
- Added `focusVisible` for non-keyboard interactions with slider thumbs for progressively enabling styles using `:focus-visible` alongside programmatic focus management
- Fixed Slider focus bugs in scrollable context
- Fixed a Slider bug where very small `step` values made the thumbs unresponsive
- Added repository.directory to all package.json files
- Updated dependencies: `@radix-ui/react-collection@1.1.9`, `@radix-ui/react-direction@1.1.2`, `@radix-ui/number@1.1.2`, `@radix-ui/primitive@1.1.4`, `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-context@1.1.4`, `@radix-ui/react-primitive@2.1.5`, `@radix-ui/react-use-controllable-state@1.2.3`, `@radix-ui/react-use-layout-effect@1.1.2`, `@radix-ui/react-use-previous@1.1.2`, `@radix-ui/react-use-size@1.1.2`

## 1.3.6

- Updated dependencies: `@radix-ui/primitive@1.1.3`, `@radix-ui/react-context@1.1.3`, `@radix-ui/react-collection@1.1.8`, `@radix-ui/react-primitive@2.1.4`

## 1.3.5

- Replace deprecated 'ElementRef' with 'ComponentRef' (#3426)
- Updated dependencies: `@radix-ui/react-collection@1.1.7`, `@radix-ui/react-primitive@2.1.3`

## 1.3.4

- Updated dependencies: `@radix-ui/react-collection@1.1.6`, `@radix-ui/react-primitive@2.1.2`

## 1.3.3

- Updated dependencies: `@radix-ui/react-collection@1.1.5`, `@radix-ui/react-primitive@2.1.1`

## 1.3.2

- Updated dependencies: `@radix-ui/react-use-controllable-state@1.2.2`

## 1.3.1

- Updated dependencies: `@radix-ui/react-use-controllable-state@1.2.1`

## 1.3.0

- All form controls with internal bubble inputs now use the Radix `Primitive` component by default. This will allow us to expose these components directly so users can better control this behavior in the future.
- Updated dependencies: `@radix-ui/react-collection@1.1.4`, `@radix-ui/react-use-controllable-state@1.2.0`, `@radix-ui/react-primitive@2.1.0`
