---
'@radix-ui/react-popper': minor
'@radix-ui/react-popover': minor
'@radix-ui/react-tooltip': minor
'@radix-ui/react-hover-card': minor
'@radix-ui/react-menu': minor
'@radix-ui/react-dropdown-menu': minor
'@radix-ui/react-context-menu': minor
'@radix-ui/react-menubar': minor
'@radix-ui/react-select': minor
'radix-ui': minor
---

Added a `collisionStrategy` prop to Popper-based content components. Set it to `"shift"` to keep the content on its preferred side and shift it into view on collision instead of flipping it to the opposite side (the default `"flip"` behavior). This prop is available on:
- `Popover.Content`
- `Tooltip.Content`
- `HoverCard.Content`
- `DropdownMenu.Content`
- `ContextMenu.Content`
- `Menubar.Content`
- `Select.Content` (with `position="popper"`)
