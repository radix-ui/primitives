---
"@radix-ui/react-popover": minor
"radix-ui": minor
---

Added a `loopFocus` prop to `Popover.Content` to control what happens when tabbing past the edges of a non-modal popover.

- `loopFocus={true}` (default): Tab wraps around inside the popover.
- `loopFocus={false}`: Tab leaves the popover as if it directly followed the trigger in the tab order.
  - Tab from the trigger moves focus into the open popover
  - Tab from the last control moves focus to the next element after the trigger
  - Shift+Tab from the first control moves focus back to the trigger
