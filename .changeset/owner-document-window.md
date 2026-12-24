---
'@radix-ui/utils': patch
'@radix-ui/react-announce': patch
'@radix-ui/react-checkbox': patch
'@radix-ui/react-dialog': patch
'@radix-ui/react-focus-guards': patch
'@radix-ui/react-focus-scope': patch
'@radix-ui/react-hover-card': patch
'@radix-ui/react-menu': patch
'@radix-ui/react-navigation-menu': patch
'@radix-ui/react-one-time-password-field': patch
'@radix-ui/react-password-toggle-field': patch
'@radix-ui/react-popover': patch
'@radix-ui/react-popper': patch
'@radix-ui/react-presence': patch
'@radix-ui/react-radio-group': patch
'@radix-ui/react-scroll-area': patch
'@radix-ui/react-select': patch
'@radix-ui/react-slider': patch
'@radix-ui/react-switch': patch
'@radix-ui/react-toast': patch
'@radix-ui/react-tooltip': patch
'radix-ui': patch
---

Use `getOwnerDocument` and `getOwnerWindow` from `@radix-ui/utils/dom` for document/window handlers, focus guards, active element lookups, and computed styles so components work when rendered into another window or iframe.
