---
"@radix-ui/react-collapsible": patch
---

Avoid scheduling a state update when the content's presence has not changed. Publish the measured content dimensions during layout so they are available on the first commit.
