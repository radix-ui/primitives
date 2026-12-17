---
'@radix-ui/utils': patch
'radix-ui': patch
---

Fixed aria-hidden utilities throwing, hanging, or hiding the wrong elements when a `<form>` contains a control whose `name` or `id` matches a built-in DOM property.
