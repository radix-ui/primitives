---
'@radix-ui/react-collapsible': patch
'radix-ui': patch
---

Fixed a bug where `Accordion` and `Collapsible` content that is open in server-rendered markup played its open animation and shifted the page while loading.
