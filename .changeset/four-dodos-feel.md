---
'@radix-ui/react-slider': minor
'radix-ui': minor
---

Added a `thumbAlignment` prop to `Slider.Root`.

- `"edge-proportional"`: Stops thumbs at the slider's edges, keeping them within its bounds. The value is proportional to the pointer's position along the slider, so a dragged thumb moves slightly less than the pointer. This is the default and matches existing behavior.
- `"edge"`: Stops thumbs at the slider's edges like `"edge-proportional"`, while keeping the point where a thumb was grabbed under the pointer as it is dragged.
- `"center"`: Centers thumbs on the slider's edges at the minimum and maximum values, letting them extend past the edges.
