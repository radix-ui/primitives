# @radix-ui/utils

## 0.0.7

- Internal changes only.
- Fixed document and window event handlers, focus guards, active element lookups, and computed styles in components rendered into another window or iframe.
- Fixed keyboard navigation, outside interactions, `aria-hidden` handling in nested shadow roots, and scrolling in a `Dialog.Content` rendered as a sibling of `Dialog.Overlay` for components inside a shadow root.

## 0.0.6

- Fixed nested modal layers that open later into an external container being hidden from the accessibility tree.
- Fixed aria-hidden utilities throwing, hanging, or hiding the wrong elements when a `<form>` contains a control whose `name` or `id` matches a built-in DOM property.

## 0.0.5

### ### `aria-hidden`

- `hideOthers`, `inertOthers`, and `suppressOthers` no longer hide elements with a `data-radix-aria-hidden-exclude` attribute or their ancestors.
- Add `notifyExcludedElementMounted` and `notifyExcludedElementUnmounting` so excluded elements that mount or unmount while the rest of the page is hidden are kept visible.

### Other updates

- Added `src` directory to published files for sourcemap support.

## 0.0.4

### **Reminder:** this package is an internal package and is not subject to semver guarantees.

- Remove several exports:
  - `ALIGN_OPTIONS`
  - `SIDE_OPTIONS`
  - `Align`
  - `Axis`
  - `Point`
  - `Side`
  - `Size`
  - `getCollisions`
  - `getContractedRect`
  - `getOppositeSide`
  - `getResizeObserverEntryBorderBoxSize`
  - `getSelector`
  - `getSelectorObj`
  - `isMainClick`
  - `isUndefined`
  - `makeId`
  - `makeRect`
  - `namespaced`
  - `observeElementRect`
  - `warningOnce`
  - `wrap`
- Move `ElementTagNameMap` and `Merge` to `@radix-ui/utils/types` module.
- Move `canUseDOM` to `@radix-ui/utils/can-use-dom` module. It is now a constant boolean value instead of a function.
- Move `rectEquals` and `clamp` to `@radix-ui/utils/math` module.
- Move `arrayRemove`, `arrayInsert`, and `wrapArray` to `@radix-ui/utils/array` module.
- Move `isFunction` to `@radix-ui/utils/type-checking` module.
- Move `warning` to `@radix-ui/utils/warning` module.
- Add new React utilities to `@radix-ui/utils/react` module.

### Other updates

## 0.0.3

- No public changelog available for 0.0.3 or previous releases.
