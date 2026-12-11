---
'@radix-ui/react-avatar': patch
---

Fix Avatar Image staying on the fallback when a valid image is supplied through `srcSet` without `src`. Use the same `srcSet` and `sizes` for the preload as for the rendered image.
