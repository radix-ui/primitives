---
'@radix-ui/react-radio-group': patch
'radix-ui': patch
---

Support all arrow keys in `RadioGroup` regardless of `orientation`, matching native radio groups and the WAI-ARIA radio group pattern. The `orientation` prop still sets `aria-orientation` and `data-orientation`.
