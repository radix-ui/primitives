# @radix-ui/react-focus-scope

## 1.4.1

- Updated dependencies: `@radix-ui/utils@0.0.8`, `@radix-ui/react-primitive@2.2.6`, `@radix-ui/react-use-callback-ref@1.1.9`

## 1.4.0

- Added a `useFocusScopeTabBoundary` hook for nested layers that move focus while an enclosing scope is paused.
- Fixed `FocusScope` losing its original stacking order after being hidden and revealed by Suspense, which let underlying dialogs reclaim focus from newer modal layers.
- Fixed `FocusScope` auto-focus, focus trapping, tab looping, and focus restoration when rendered inside an open shadow root.
- Fixed the focused element not being scrolled into view when Tab or Shift+Tab wraps inside a `FocusScope`.
- Fixed `Tab` handling around native radio groups, which are now treated as a single tab stop. Previously `Tab` could leave a looping focus scope from a group at its edge. Focus also moves to the checked radio rather than the first one when a focus scope mounts.
- Fixed document and window event handlers, focus guards, active element lookups, and computed styles in components rendered into another window or iframe.
- Updated dependencies: `@radix-ui/utils@0.0.7`, `@radix-ui/react-primitive@2.2.5`, `@radix-ui/react-use-callback-ref@1.1.8`

## 1.3.5

- Fixed portal regression with nested layers inside a modal element when both open in the same update.
- Fixed a trapped `FocusScope` recursing unboundedly when an element outside the scope refocuses itself on blur; focus restoration is now guarded against re-entrancy.
- Updated dependencies: `@radix-ui/react-primitive@2.2.4`

## 1.3.4

- Added `src` directory to published files for sourcemap support.
- Updated dependencies: `@radix-ui/react-compose-refs@1.1.7`, `@radix-ui/react-primitive@2.2.3`, `@radix-ui/react-use-callback-ref@1.1.7`

## 1.3.3

- Fixed a trapped `FocusScope` moving focus to its container when an element inside it was removed while focus was moving between two elements.
- Updated dependencies: `@radix-ui/react-primitive@2.2.2`

## 1.3.2

- Fixed `Escape` and `Tab` being handled while an [input method editor composition](https://developer.mozilla.org/en-US/docs/Glossary/Input_method_editor) is open.
- Updated dependencies: `@radix-ui/react-compose-refs@1.1.6`, `@radix-ui/react-primitive@2.2.1`, `@radix-ui/react-use-callback-ref@1.1.6`

## 1.3.1

- Fixed a type regression where callback props that were previously declared as methods rejected handlers whose parameter is narrower than the prop's.

## 1.3.0

- Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag.
- Fixed `FocusScope` throwing a `TypeError` in test environments after teardown.
- Updated dependencies: `@radix-ui/react-primitive@2.2.0`, `@radix-ui/react-use-callback-ref@1.1.5`

## 1.2.0

- Fixed nested, portalled layers being unusable inside a modal layer. A non-modal popover rendered inside a modal Dialog previously broke some user interactions because the modal layer's trapped `FocusScope` reclaimed focus, and its `RemoveScroll` only allowed scrolling within the modal content.
- Added `FocusScopeBranchProviderProps` export
- Updated dependencies: `@radix-ui/react-primitive@2.1.11`

## 1.1.16

- Reverted breaking changes that caused compatibility issues with React Server Components.
- Updated dependencies: `@radix-ui/react-compose-refs@1.1.5`, `@radix-ui/react-primitive@2.1.10`, `@radix-ui/react-use-callback-ref@1.1.4`

## 1.1.15

- Updated dependencies: `@radix-ui/react-primitive@2.1.9`

## 1.1.14

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.
- Updated dependencies: `@radix-ui/react-compose-refs@1.1.4`, `@radix-ui/react-primitive@2.1.8`, `@radix-ui/react-use-callback-ref@1.1.3`

## 1.1.13

- Improved tree-shaking so bundlers can drop unused components. Component parts are now marked `/* @__PURE__ */` and use named render functions instead of `Component.displayName = ...` assignments, which previously prevented dead-code elimination with some bundlers.
- Updated dependencies: `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-primitive@2.1.7`, `@radix-ui/react-use-callback-ref@1.1.2`

## 1.1.12

- Improved performance by reducing forced reflow in `FocusScope` and `Presence`

## 1.1.11

- Fixed infinite re-render loop in React 19 caused by unstable composed ref callback references.

### Other updates

- Updated dependencies: `@radix-ui/react-primitive@2.1.7`

## 1.1.10

- Updated dependencies: `@radix-ui/react-primitive@2.1.6`

## 1.1.9

- Added repository.directory to all package.json files
- Updated dependencies: `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-primitive@2.1.5`, `@radix-ui/react-use-callback-ref@1.1.2`

## 1.1.8

- Updated dependencies: `@radix-ui/react-primitive@2.1.4`

## 1.1.7

- Replace deprecated 'ElementRef' with 'ComponentRef' (#3426)
- Updated dependencies: `@radix-ui/react-primitive@2.1.3`

## 1.1.6

- Updated dependencies: `@radix-ui/react-primitive@2.1.2`

## 1.1.5

- Updated dependencies: `@radix-ui/react-primitive@2.1.1`

## 1.1.4

- Updated dependencies: `@radix-ui/react-primitive@2.1.0`
