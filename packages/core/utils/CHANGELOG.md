# @radix-ui/utils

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
