import * as React from 'react';
import { getOwnerDocument } from '@radix-ui/utils/dom';

interface DocumentFocusGuards {
  /** Number of components which have requested interest to have focus guards */
  count: number;
  start: HTMLSpanElement;
  end: HTMLSpanElement;
}

/**
 * Cached references to the single shared pair of edge guards per document.
 * Keeping these at module scope lets us avoid scanning the whole document
 * (`querySelectorAll`) and re-inserting the guards on every overlay mount.
 */
const guardsByDocument = new WeakMap<Document, DocumentFocusGuards>();

interface FocusGuardsProps {
  children?: React.ReactNode | undefined;
}

function FocusGuards(props: FocusGuardsProps) {
  useFocusGuards();
  return props.children;
}

/**
 * Injects a pair of focus guards at the edges of the whole DOM tree
 * to ensure `focusin` & `focusout` events can be caught consistently.
 */
function useFocusGuards(ownerDocument?: Document | null) {
  React.useEffect(() => {
    // When `ownerDocument` is explicitly `null` (e.g. a ref has not attached yet),
    // wait until the owning document is known instead of briefly touching the global document.
    if (ownerDocument === null) {
      return;
    }

    const doc = getOwnerDocument(ownerDocument);
    if (!doc.body) {
      return;
    }

    let entry = guardsByDocument.get(doc);
    if (!entry) {
      entry = { count: 0, start: createFocusGuard(doc), end: createFocusGuard(doc) };
      guardsByDocument.set(doc, entry);
    }
    const { start, end } = entry;

    // Only mutate the DOM when the edge invariant is actually broken. Writing
    // to `document.body` dirties layout and forces a synchronous reflow once
    // sibling effects read layout (Popper measuring, react-remove-scroll,
    // aria-hidden, FocusScope), so skipping no-op moves avoids that cost on
    // every mount. The trailing guard still gets re-asserted to last whenever a
    // newly portaled node lands after it (portals append to the end of
    // `document.body`). See https://github.com/radix-ui/primitives/issues/2812
    if (doc.body.firstElementChild !== start) {
      doc.body.insertAdjacentElement('afterbegin', start);
    }
    if (doc.body.lastElementChild !== end) {
      doc.body.insertAdjacentElement('beforeend', end);
    }
    entry.count++;

    return () => {
      if (entry.count === 1) {
        entry.start.remove();
        entry.end.remove();
        guardsByDocument.delete(doc);
      }
      entry.count = Math.max(0, entry.count - 1);
    };
  }, [ownerDocument]);
}

function createFocusGuard(ownerDocument: Document) {
  const element = ownerDocument.createElement('span');
  element.setAttribute('data-radix-focus-guard', '');
  element.tabIndex = 0;
  element.style.outline = 'none';
  element.style.opacity = '0';
  element.style.position = 'fixed';
  element.style.pointerEvents = 'none';
  return element;
}

export {
  FocusGuards,
  //
  FocusGuards as Root,
  //
  useFocusGuards,
};
