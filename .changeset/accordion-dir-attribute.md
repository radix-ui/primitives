---
"@radix-ui/react-accordion": patch
"radix-ui": patch
---

Fixed `Accordion.Root` not rendering the `dir` attribute on its root element. The resolved direction (from the `dir` prop or `DirectionProvider`) is now applied, consistent with other components like `RadioGroup` and `Tabs`.
