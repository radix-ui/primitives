---
'@radix-ui/react-form': patch
'radix-ui': patch
---

Fixed a controlled native `select` in `Form.Control` reporting its previous value to `onChange`, and its validity being cleared right after it was validated on change.
