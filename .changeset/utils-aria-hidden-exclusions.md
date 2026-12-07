---
'@radix-ui/utils': patch
---

### `aria-hidden`

- `hideOthers`, `inertOthers`, and `suppressOthers` no longer hide elements with a `data-radix-aria-hidden-exclude` attribute or their ancestors.
- Add `notifyExcludedElementMounted` and `notifyExcludedElementUnmounting` so excluded elements that mount or unmount while the rest of the page is hidden are kept visible.
