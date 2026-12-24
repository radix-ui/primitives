---
"@radix-ui/react-popover": minor
"@radix-ui/react-dialog": minor
"@radix-ui/react-select": minor
"@radix-ui/react-menu": minor
"radix-ui": minor
---

Replaced the `react-remove-scroll` dependency with an internal fork.

If your app also uses `react-remove-scroll` directly, its scroll locks and ours no longer know about each other. A `react-remove-scroll` lock that is active alongside an open Radix component, rather than wrapping it, may block scrolling inside that component.
