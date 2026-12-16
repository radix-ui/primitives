---
'@radix-ui/react-slider': patch
'radix-ui': patch
---

Fixed touch drags on a `Slider` stopping after the first move in some browsers. `Slider.Root` now sets `touch-action: none` by default for non-disabled sliders.
