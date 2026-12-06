---
'@radix-ui/react-focus-scope': patch
'radix-ui': patch
---

Fixed a trapped `FocusScope` moving focus to its container when an element inside it was removed while focus was moving between two elements.
