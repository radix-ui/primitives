# @radix-ui/react-use-escape-keydown

## 1.1.10

- Updated dependencies: `@radix-ui/utils@0.0.8`, `@radix-ui/react-use-callback-ref@1.1.9`

## 1.1.9

- Updated dependencies: `@radix-ui/utils@0.0.7`, `@radix-ui/react-use-callback-ref@1.1.8`

## 1.1.8

- Added `src` directory to published files for sourcemap support.
- Updated dependencies: `@radix-ui/react-use-callback-ref@1.1.7`

## 1.1.7

- Fixed `Escape` and `Tab` being handled while an [input method editor composition](https://developer.mozilla.org/en-US/docs/Glossary/Input_method_editor) is open.
- Updated dependencies: `@radix-ui/react-use-callback-ref@1.1.6`

## 1.1.6

- Updated dependencies: `@radix-ui/react-use-callback-ref@1.1.5`

## 1.1.5

- Reverted breaking changes that caused compatibility issues with React Server Components.
- Updated dependencies: `@radix-ui/react-use-callback-ref@1.1.4`

## 1.1.4

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.
- Updated dependencies: `@radix-ui/react-use-callback-ref@1.1.3`

## 1.1.3

- Deprecated `useEscapeKeydown` in favor of attaching listeners directly via `useEffect` for more granular control over how callbacks are stabilized, when to detach listeners, etc. This package itself will be deprecated in the near future.

### Other updates

## 1.1.2

- Added repository.directory to all package.json files
- Updated dependencies: `@radix-ui/react-use-callback-ref@1.1.2`
