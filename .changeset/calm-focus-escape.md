---
"@radix-ui/react-popover": minor
"radix-ui": minor
---

Added a `loopFocus` prop to `Popover.Content` for non-modal popovers. Set it to `false` to that Tab moves focus out of the popover from its last control instead of wrapping back to the first (the default `true` behavior). This prop is a no-op for modal popovers.
