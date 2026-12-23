---
'@radix-ui/react-focus-scope': patch
'@radix-ui/react-navigation-menu': patch
'@radix-ui/react-popover': patch
'@radix-ui/react-toast': patch
'radix-ui': patch
---

Fixed `Tab` handling around native radio groups, which are now treated as a single tab stop. Previously `Tab` could leave a looping focus scope, such as a `Dialog`, from a group at its edge. Focus also moves to the checked radio rather than the first one when a focus scope mounts.
