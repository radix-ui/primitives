---
'@radix-ui/react-id': patch
'radix-ui': patch
---

Fixed `useId` scheduling a redundant update after mount in React 18 and later, which could make lists that grow from an effect hit React 19's "Maximum update depth exceeded" error.
