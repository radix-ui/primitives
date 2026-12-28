# @radix-ui/react-scroll-area

## 1.4.7

- Fixed horizontal scrolling over an RTL `ScrollArea` scrollbar also scrolling the parent before reaching an edge.
- Fixed `ScrollArea.Thumb` leaking its `requestAnimationFrame` scroll loop when unmounted while scrolling.
- Updated dependencies: `@radix-ui/utils@0.0.8`, `@radix-ui/react-presence@1.1.17`, `@radix-ui/react-slot@1.5.6`, `@radix-ui/react-use-layout-effect@1.1.8`, `@radix-ui/react-primitive@2.2.6`, `@radix-ui/react-use-callback-ref@1.1.9`

## 1.4.6

- Fixed document and window event handlers, focus guards, active element lookups, and computed styles in components rendered into another window or iframe.
- Updated dependencies: `@radix-ui/react-slot@1.5.5`, `@radix-ui/react-use-layout-effect@1.1.7`, `@radix-ui/utils@0.0.7`, `@radix-ui/react-presence@1.1.16`, `@radix-ui/react-primitive@2.2.5`, `@radix-ui/react-use-callback-ref@1.1.8`

## 1.4.5

- Updated dependencies: `@radix-ui/utils@0.0.6`, `@radix-ui/react-presence@1.1.15`, `@radix-ui/react-slot@1.5.4`, `@radix-ui/react-primitive@2.2.4`

## 1.4.4

- Updated dependencies: `@radix-ui/react-presence@1.1.14`

## 1.4.3

- Added `src` directory to published files for sourcemap support.
- Updated dependencies: `@radix-ui/react-compose-refs@1.1.7`, `@radix-ui/react-context@1.3.2`, `@radix-ui/react-direction@1.2.2`, `@radix-ui/react-presence@1.1.13`, `@radix-ui/react-primitive@2.2.3`, `@radix-ui/react-slot@1.5.3`, `@radix-ui/react-use-callback-ref@1.1.7`, `@radix-ui/react-use-layout-effect@1.1.6`, `@radix-ui/utils@0.0.5`

## 1.4.2

- Updated dependencies: `@radix-ui/utils@0.0.4`, `@radix-ui/react-slot@1.5.2`, `@radix-ui/react-primitive@2.2.2`

## 1.4.1

- Added explicit `presentation` role to `ScrollArea.Content` to prevent browsers from inferring `table` based on its display style.
- Updated dependencies: `@radix-ui/env-check@0.0.2`, `@radix-ui/primitive@1.2.1`, `@radix-ui/react-context@1.3.1`, `@radix-ui/number@1.1.4`, `@radix-ui/react-compose-refs@1.1.6`, `@radix-ui/react-direction@1.2.1`, `@radix-ui/react-presence@1.1.12`, `@radix-ui/react-primitive@2.2.1`, `@radix-ui/react-slot@1.5.1`, `@radix-ui/react-use-callback-ref@1.1.6`, `@radix-ui/react-use-layout-effect@1.1.5`

## 1.4.0

- Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag.
- Fixed a bug resulting from incorrect tree-shaking in SWC-minified code.
- Updated dependencies: `@radix-ui/primitive@1.2.0`, `@radix-ui/react-context@1.3.0`, `@radix-ui/react-direction@1.2.0`, `@radix-ui/react-primitive@2.2.0`, `@radix-ui/react-slot@1.5.0`, `@radix-ui/react-use-callback-ref@1.1.5`

## 1.3.0

- Added a `ScrollArea.Content` part so consumers can own the wrapper element implicitly rendered by `ScrollArea.Viewport`. Pass `disableImplicitContentElement` to the viewport and render `ScrollArea.Content` as its child.

  ```tsx
  <ScrollArea.Root>
    <ScrollArea.Viewport disableImplicitContentElement>
      <ScrollArea.Content>{children}</ScrollArea.Content>
    </ScrollArea.Viewport>
    <ScrollArea.Scrollbar>
      <ScrollArea.Thumb />
    </ScrollArea.Scrollbar>
  </ScrollArea.Root>
  ```

  In the next major release, the viewport will no longer render this element implicitly. We recommend migrating to this API now for a smoother upgrade.

- Fixed a bug where `asChild` on `ScrollArea.Viewport` merged props onto the implicit content element instead of the consumer's element.
- Updated dependencies: `@radix-ui/react-slot@1.4.0`, `@radix-ui/react-direction@1.1.5`, `@radix-ui/react-primitive@2.1.11`, `@radix-ui/react-presence@1.1.11`

## 1.2.18

- Reverted breaking changes that caused compatibility issues with React Server Components.
- Updated dependencies: `@radix-ui/react-compose-refs@1.1.5`, `@radix-ui/react-context@1.2.2`, `@radix-ui/react-direction@1.1.4`, `@radix-ui/react-presence@1.1.10`, `@radix-ui/react-primitive@2.1.10`, `@radix-ui/react-use-callback-ref@1.1.4`, `@radix-ui/react-use-layout-effect@1.1.4`

## 1.2.17

- Updated dependencies: `@radix-ui/react-primitive@2.1.9`

## 1.2.16

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.
- Updated dependencies: `@radix-ui/number@1.1.3`, `@radix-ui/primitive@1.1.7`, `@radix-ui/react-compose-refs@1.1.4`, `@radix-ui/react-context@1.2.1`, `@radix-ui/react-direction@1.1.3`, `@radix-ui/react-presence@1.1.9`, `@radix-ui/react-primitive@2.1.8`, `@radix-ui/react-use-callback-ref@1.1.3`, `@radix-ui/react-use-layout-effect@1.1.3`

## 1.2.15

- Improved tree-shaking so bundlers can drop unused components. Component parts are now marked `/* @__PURE__ */` and use named render functions instead of `Component.displayName = ...` assignments, which previously prevented dead-code elimination with some bundlers.
- Updated dependencies: `@radix-ui/react-presence@1.1.8`, `@radix-ui/primitive@1.1.6`, `@radix-ui/number@1.1.2`, `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-context@1.2.0`, `@radix-ui/react-direction@1.1.2`, `@radix-ui/react-primitive@2.1.7`, `@radix-ui/react-use-callback-ref@1.1.2`, `@radix-ui/react-use-layout-effect@1.1.2`

## 1.2.14

- Fixed `--radix-scroll-area-corner-width` and `--radix-scroll-area-corner-height` not resetting to `0` when the corner is removed (eg. when one of the scrollbars is no longer visible). Previously these values would stick around and leave a permanent gap on the remaining scrollbar.
- Updated dependencies: `@radix-ui/primitive@1.1.5`, `@radix-ui/react-context@1.2.0`, `@radix-ui/react-presence@1.1.7`

## 1.2.13

- Fixed infinite re-render loop in React 19 caused by unstable composed ref callback references.

### Other updates

- Updated dependencies: `@radix-ui/react-primitive@2.1.7`

## 1.2.12

- Stabilized the viewport style tag unless the nonce changes.
- Fixed `Duplicate index signature` errors that surfaced when consuming multiple packages together.
- Updated dependencies: `@radix-ui/react-primitive@2.1.6`

## 1.2.11

- Fixed missing `data-state` attribute for Scroll Area scrollbars
- Added repository.directory to all package.json files
- Updated dependencies: `@radix-ui/react-presence@1.1.6`, `@radix-ui/react-direction@1.1.2`, `@radix-ui/number@1.1.2`, `@radix-ui/primitive@1.1.4`, `@radix-ui/react-compose-refs@1.1.3`, `@radix-ui/react-context@1.1.4`, `@radix-ui/react-primitive@2.1.5`, `@radix-ui/react-use-callback-ref@1.1.2`, `@radix-ui/react-use-layout-effect@1.1.2`

## 1.2.10

- Updated dependencies: `@radix-ui/react-presence@1.1.5`, `@radix-ui/primitive@1.1.3`, `@radix-ui/react-context@1.1.3`, `@radix-ui/react-primitive@2.1.4`

## 1.2.9

- Replace deprecated 'ElementRef' with 'ComponentRef' (#3426)
- Updated dependencies: `@radix-ui/react-primitive@2.1.3`

## 1.2.8

- Updated dependencies: `@radix-ui/react-primitive@2.1.2`

## 1.2.7

- Updated dependencies: `@radix-ui/react-primitive@2.1.1`

## 1.2.6

- Updated dependencies: `@radix-ui/react-presence@1.1.4`

## 1.2.5

- Updated dependencies: `@radix-ui/react-primitive@2.1.0`
