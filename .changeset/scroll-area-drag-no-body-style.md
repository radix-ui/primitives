---
'@radix-ui/react-scroll-area': patch
'radix-ui': patch
---

Fixed `Scrollbar` dragging mutating `document.body.style.webkitUserSelect`. Changing an inherited style on `<body>` invalidates style for the entire document and forces a full style recalculation, which can stall the main thread for around a second on large DOMs. Text selection during the drag is now blocked with a capture-phase `selectstart` listener instead, preserving the Safari behavior the style mutation was working around.
