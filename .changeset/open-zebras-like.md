---
"radix-ui": minor
---

Added a new `Meter` primitive for displaying a numeric value within a range.

`Meter` provides accessible meter semantics, associates an optional `Meter.Label`, and formats the current value for display and assistive technology. Compose it with `Meter.Track`, `Meter.Indicator`, and `Meter.Value`.

```tsx
import { Meter } from 'radix-ui';

export default function() {
  return (
    <Meter.Root value={24}>
      <Meter.Label>Storage Used</Meter.Label>
      <Meter.Value />
      <Meter.Track>
        <Meter.Indicator />
      </Meter.Track>
    </Meter.Root>
  )
}
```
