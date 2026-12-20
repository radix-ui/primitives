---
'@radix-ui/react-roving-focus': minor
'@radix-ui/react-radio-group': patch
'radix-ui': patch
---

Fixed a bug where quickly releasing an arrow key left the newly focused `RadioGroup` item unchecked, fixed `RovingFocusGroup` focus tracking inside Shadow DOM, added an optional `onRovingFocus` prop to `RovingFocusGroup.Item`, and exported the `FocusIntent` type from `@radix-ui/react-roving-focus`.
