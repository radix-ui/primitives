---
"radix-ui": minor
---

Added a new `NumberField` primitive for entering and adjusting a numeric value.

`NumberField` formats and parses numbers in the user's locale, and changes the value with the keyboard, buttons that repeat while held, the wheel, or by dragging a `NumberField.ScrubArea`. Render `NumberField.HiddenInput` to submit the unformatted value with a form.

This API is currently unstable, and we hope you'll help us test it out! Import the primitive using the `unstable_` prefix.

```tsx
import { unstable_NumberField as NumberField } from 'radix-ui';

export default function() {
  return (
    <NumberField.Root name="amount" defaultValue={100} min={0}>
      <NumberField.ScrubArea>
        <label htmlFor="amount">Amount</label>
        <NumberField.ScrubAreaCursor>↔</NumberField.ScrubAreaCursor>
      </NumberField.ScrubArea>
      <NumberField.Group>
        <NumberField.Decrement>-</NumberField.Decrement>
        <NumberField.Input id="amount" />
        <NumberField.Increment>+</NumberField.Increment>
      </NumberField.Group>
      <NumberField.HiddenInput />
    </NumberField.Root>
  )
}
```
