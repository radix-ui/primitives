---
'@radix-ui/react-popper': patch
"radix-ui": patch
---

Fixed the transform origin of Popper-based content without an arrow not accounting for collision shifting, which detached origin-aware animations from their alignment point.
