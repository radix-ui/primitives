---
'@radix-ui/react-slider': minor
'radix-ui': minor
---

Added a `thumbAlignment` prop to `Slider.Root`.

- `"edge"`: Stops thumbs at the slider's edges, keeping them within its bounds. This is the default and matches existing behavior.
- `"edge-track-cursor"`: Stops thumbs at the slider's edges like `"edge"`, while keeping the point where a thumb was grabbed under the cursor as it is dragged.
- `"center"`: Centers thumbs on the slider's edges at the minimum and maximum values, letting them extend past the edges.
