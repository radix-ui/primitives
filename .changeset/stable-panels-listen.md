---
"@radix-ui/react-presence": patch
---

Subscribe to animation events without scheduling an update when a DOM node is attached. This avoids extra synchronous renders for components that use Presence with a render function.
