# @radix-ui/react-use-size

## 1.1.10

- Updated dependencies: `@radix-ui/react-use-layout-effect@1.1.8`

## 1.1.9

- Updated dependencies: `@radix-ui/react-use-layout-effect@1.1.7`

## 1.1.8

- Added a `Size` type export.
- Fixed `useSize` triggering a re-render when the element's width and height are unchanged.

## 1.1.7

- Added `src` directory to published files for sourcemap support.
- Updated dependencies: `@radix-ui/react-use-layout-effect@1.1.6`

## 1.1.6

- Updated dependencies: `@radix-ui/react-use-layout-effect@1.1.5`

## 1.1.5

- Wrap the `ResizeObserver` callback in `requestAnimationFrame` to avoid the benign `ResizeObserver loop completed with undelivered notifications` error in performance-heavy applications.

## 1.1.4

- Reverted breaking changes that caused compatibility issues with React Server Components.
- Updated dependencies: `@radix-ui/react-use-layout-effect@1.1.4`

## 1.1.3

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.
- Updated dependencies: `@radix-ui/react-use-layout-effect@1.1.3`

## 1.1.2

- Added repository.directory to all package.json files
- Updated dependencies: `@radix-ui/react-use-layout-effect@1.1.2`
