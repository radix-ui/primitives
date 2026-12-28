import { canUseDOM } from './can-use-dom.js';

export function composeEventHandlers<E extends { defaultPrevented: boolean }>(
  originalEventHandler?: (event: E) => void,
  ourEventHandler?: (event: E) => void,
  { checkForDefaultPrevented = true }: { checkForDefaultPrevented?: boolean | undefined } = {},
) {
  return function handleEvent(event: E) {
    originalEventHandler?.(event);

    if (checkForDefaultPrevented === false || !event || !event.defaultPrevented) {
      return ourEventHandler?.(event);
    }
  };
}

/**
 * Normalizes an `id` prop to a non-empty string, or `undefined` if there isn't
 * one. We type ids internally as strings, but in some versions of React's types
 * a number can be passed without type errors.
 */
export function toValidId(value: unknown): string | undefined {
  if (typeof value === 'number') {
    return String(value);
  }
  if (typeof value === 'string' && value !== '') {
    return value;
  }
  return undefined;
}

export function isDocument(node: Node): node is Document {
  return node.nodeType === Node.DOCUMENT_NODE;
}

export function getOwnerWindow(element: Node | null | undefined) {
  if (!canUseDOM) {
    throw new Error('Cannot access window outside of the DOM');
  }
  // oxlint-disable-next-line radix/no-global-dom -- Global fallback when the document has no defaultView.
  return getOwnerDocument(element).defaultView ?? window;
}

export function getOwnerDocument(element: Node | null | undefined) {
  if (!canUseDOM) {
    throw new Error('Cannot access document outside of the DOM');
  }
  if (element && isDocument(element)) {
    return element;
  }
  // oxlint-disable-next-line radix/no-global-dom -- Global fallback when no element is provided.
  return element?.ownerDocument ?? document;
}

/**
 * Lifted from https://github.com/ariakit/ariakit/blob/main/packages/ariakit-core/src/utils/dom.ts#L37
 * MIT License, Copyright (c) AriaKit.
 */
export function getActiveElement(
  node: Node | null | undefined,
  activeDescendant = false,
): HTMLElement | null {
  const { activeElement } = getOwnerDocument(node);
  if (!activeElement?.nodeName) {
    // `activeElement` might be an empty object if we're interacting with elements
    // inside of an iframe.
    return null;
  }

  if (isFrame(activeElement) && activeElement.contentDocument) {
    // Not its `body`: an SVG document has none, and `null` would resolve to the global document.
    return getActiveElement(activeElement.contentDocument, activeDescendant);
  }

  if (activeDescendant) {
    const id = activeElement.getAttribute('aria-activedescendant');
    if (id) {
      const element = getOwnerDocument(activeElement).getElementById(id);
      if (element) {
        return element;
      }
    }
  }

  return activeElement as HTMLElement | null;
}

export function isDocumentOrShadowRoot(node: Node): node is Document | ShadowRoot {
  return (
    node.nodeType === Node.DOCUMENT_NODE ||
    (node.nodeType === Node.DOCUMENT_FRAGMENT_NODE && 'activeElement' in node)
  );
}

/**
 * Returns the focused element as seen from the tree `node` is rendered in.
 * Inside a shadow root, `document.activeElement` is the shadow host rather than
 * the focused element, so this reads `activeElement` from the node's root and
 * falls back to the document when focus is outside that shadow root.
 */
export function getRootActiveElement(node: Node): Element | null {
  const ownerDocument = getOwnerDocument(node);
  const rootNode = node.getRootNode();
  if (isDocumentOrShadowRoot(rootNode)) {
    return rootNode.activeElement ?? ownerDocument.activeElement;
  }
  return ownerDocument.activeElement;
}

export function isFrame(element: Element): element is HTMLIFrameElement {
  return element.tagName === 'IFRAME';
}

/**
 * Returns a list of potential tabbable candidates.
 *
 * NOTE: This is only a close approximation. For example it doesn't take into account cases like when
 * elements are not visible. This cannot be worked out easily by just reading a property, but rather
 * necessitate runtime knowledge (computed styles, etc). We deal with these cases separately.
 *
 * See: https://developer.mozilla.org/en-US/docs/Web/API/TreeWalker
 * Credit: https://github.com/discord/focus-layers/blob/master/src/util/wrapFocus.tsx#L1
 */
export function getTabbableCandidates(
  container: HTMLElement,
  {
    acceptNode,
    position,
  }: {
    /**
     * An element to include even if it isn't tabbable, to find its place among
     * the candidates.
     */
    position?: Element | null | undefined;
    /**
     * Replaces the default check for which elements are candidates. It isn't
     * called for `position`.
     * @returns `NodeFilter.FILTER_ACCEPT` to include the element, `FILTER_SKIP`
     * to leave it out, or `FILTER_REJECT` to also leave out everything inside
     * it.
     */
    acceptNode?(node: Element): number;
  } = {},
) {
  const nodes: HTMLElement[] = [];
  const document = getOwnerDocument(container);
  const isUntabbableRadio = createUntabbableRadioCheck();
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_ELEMENT, {
    acceptNode: (node: Element) => {
      if (node === position) {
        return NodeFilter.FILTER_ACCEPT;
      }

      return acceptNode
        ? acceptNode(node)
        : isTabbableCandidate(node) && !isUntabbableRadio(node)
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_SKIP;
    },
  });

  while (walker.nextNode()) {
    nodes.push(walker.currentNode as HTMLElement);
  }
  // we do not take into account the order of nodes with positive `tabIndex` as it
  // hinders accessibility to have tab order different from visual order.
  return nodes;
}

/**
 * Returns the candidates that Tab can move to from `element`, nearest first.
 * `candidates` should be in the direction focus is moving in. All of them are
 * returned when `element` isn't one of them.
 */
export function getNextTabbableCandidates(candidates: HTMLElement[], element: Element | null) {
  const nextCandidates = candidates.slice(
    candidates.findIndex((candidate) => candidate === element) + 1,
  );
  if (!element || !isRadioInputElement(element)) {
    return nextCandidates;
  }
  // Every radio is a candidate in a group with nothing checked, but Tab leaves
  // the group rather than moving from one to the next
  return nextCandidates.filter(
    (candidate) =>
      !isRadioInputElement(candidate) ||
      candidate.checked ||
      !isInSameRadioGroup(candidate, element),
  );
}

/**
 * Returns a function that checks whether an element is a radio that tab skips. A
 * native radio group is a single tab stop, but the others still report a
 * `tabIndex` of 0. Each group is only looked up once, so create a new check
 * whenever the checked radio may have changed.
 */
export function createUntabbableRadioCheck() {
  const skippedRadios = new Set<Element>();
  const visitedRadios = new Set<Element>();
  return function isUntabbableRadio(element: Element) {
    if (isRadioInputElement(element) && !visitedRadios.has(element)) {
      const radioGroup = getRadioGroup(element);
      const checkedRadio = radioGroup.find(
        // Browsers ignore a checked radio that can't be focused
        (radio) =>
          radio.checked &&
          isTabbableCandidate(radio) &&
          isVisible(radio) &&
          !radio.closest('[inert]'),
      );

      for (const radio of radioGroup) {
        visitedRadios.add(radio);
        if (checkedRadio && radio !== checkedRadio) {
          skippedRadios.add(radio);
        }
      }
    }
    return skippedRadios.has(element);
  };
}

export function isInSameRadioGroup(element: Element, otherElement: Element) {
  if (!isRadioInputElement(element) || !isRadioInputElement(otherElement)) {
    return false;
  }
  if (element === otherElement) {
    return true;
  }
  return (
    element.name !== '' &&
    element.name === otherElement.name &&
    element.form === otherElement.form &&
    element.getRootNode() === otherElement.getRootNode()
  );
}

function getRadioGroup(radio: HTMLInputElement): HTMLInputElement[] {
  if (!radio.name) {
    return [radio];
  }
  const rootNode = radio.getRootNode() as Document | ShadowRoot | Element;
  return Array.from(rootNode.querySelectorAll<HTMLInputElement>('input[type="radio"]')).filter(
    (otherRadio) => isInSameRadioGroup(otherRadio, radio),
  );
}

export function isNode(target: EventTarget | null | undefined): target is Node {
  return target != null && typeof (target as Partial<Node>).nodeType === 'number';
}

export function isShadowRoot(node: Node): node is ShadowRoot {
  return node.nodeType === Node.DOCUMENT_FRAGMENT_NODE && 'host' in node;
}

export function isDOMElement(node: Node): node is Element {
  return node.nodeType === Node.ELEMENT_NODE;
}

export function isHTMLElement(element: Element): element is HTMLElement {
  return 'offsetParent' in element;
}

export function isSVGElement(element: Element): element is SVGElement {
  return 'ownerSVGElement' in element;
}

export function isHTMLOrSVGElement(element: Node): element is HTMLElement | SVGElement {
  return 'offsetParent' in element || 'ownerSVGElement' in element;
}

export function isFormElement(element: Element | null | undefined): element is HTMLFormElement {
  return element?.tagName === 'FORM';
}

/**
 * Calls `onReset` each time the form resets, unless the `reset` event is
 * canceled.
 *
 * React calls `onReset` props from its root container, which is after listeners
 * on the form itself. Whether the event is canceled is only known at the end of
 * its path, so that is where this checks. A microtask would be too early, since
 * those run between listeners when the user resets the form.
 *
 * `onReset` runs before the browser resets the form's native controls, unless
 * the event's propagation is stopped. It runs in a later task in that case.
 *
 * @returns A function that removes the listener.
 */
export function addFormResetListener(form: HTMLFormElement, onReset: (event: Event) => void) {
  const ownerWindow = getOwnerWindow(form);
  let pendingReset: { settle(): void; discard(): void } | null = null;

  const handleReset = (event: Event) => {
    // A form can't reset while it's already resetting, so the previous event is
    // done by now
    pendingReset?.settle();
    const eventPath = event.composedPath();
    const lastTarget = eventPath[eventPath.length - 1];

    const discard = () => {
      pendingReset = null;
      lastTarget?.removeEventListener('reset', handlePathEnd);
      ownerWindow.clearTimeout(timerId);
    };
    const settle = () => {
      discard();
      if (!event.defaultPrevented) {
        onReset(event);
      }
    };
    const handlePathEnd = (endEvent: Event) => {
      // Another form can reset before this event is done
      if (endEvent === event) {
        settle();
      }
    };

    lastTarget?.addEventListener('reset', handlePathEnd);
    const timerId = ownerWindow.setTimeout(settle);
    pendingReset = { settle, discard };
  };

  form.addEventListener('reset', handleReset);
  return () => {
    form.removeEventListener('reset', handleReset);
    pendingReset?.discard();
  };
}

export function isInputElement(element: Element): element is HTMLInputElement {
  return element.tagName === 'INPUT';
}

export function isRadioInputElement(
  element: Element,
): element is HTMLInputElement & { type: 'radio' } {
  return element.tagName === 'INPUT' && (element as HTMLInputElement).type === 'radio';
}

export function isFieldsetDisabled(element: Element | null) {
  return getFieldsets(element).some((fieldset) => fieldset.disabled);
}

/**
 * Returns every `fieldset` that disables the element when it is disabled. This
 * leaves out a `fieldset` whose first `legend` contains the element.
 *
 * See: https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#concept-fe-disabled
 */
export function getFieldsets(element: Element | null) {
  const fieldsets: HTMLFieldSetElement[] = [];
  let fieldset = element?.closest('fieldset');
  while (fieldset) {
    const legend = Array.from(fieldset.children).find((child) => child.tagName === 'LEGEND');
    if (!legend?.contains(element)) {
      fieldsets.push(fieldset);
    }
    fieldset = fieldset.parentElement?.closest('fieldset');
  }
  return fieldsets;
}

/**
 * Returns whether an element is a potential tabbable candidate. The same
 * caveats as for `getTabbableCandidates` apply.
 */
export function isTabbableCandidate(element: Element): element is HTMLElement {
  const isHiddenInput = isInputElement(element) && element.type === 'hidden';
  // The `disabled` property is `false` for controls in a disabled `fieldset`
  const isDisabled = (element as HTMLInputElement).disabled || element.matches(':disabled');
  if (isDisabled || (element as HTMLElement).hidden || isHiddenInput) {
    return false;
  }

  // `.tabIndex` is not the same as the `tabindex` attribute. It works on the
  // runtime's understanding of tabbability, so this automatically accounts for
  // any kind of element that could be tabbed to.
  return (element as HTMLElement).tabIndex >= 0;
}

/**
 * Returns the first and last tabbable elements inside a container.
 */
export function getTabbableEdges(container: HTMLElement) {
  const candidates = getTabbableCandidates(container);
  const first = findVisible(candidates, container);
  const last = findVisible(candidates.reverse(), container);
  return [first, last] as const;
}

/**
 * Returns the first visible element in a list.
 * NOTE: Only checks visibility up to the `container`.
 */
export function findVisible(elements: HTMLElement[], container: HTMLElement) {
  // `checkVisibility` performs a single native check for `visibility: hidden`
  // and `display: none` across the ancestor chain. This avoids the repeated
  // `getComputedStyle` calls per ancestor that the fallback path requires,
  // which reduces the cost of style resolution triggered by earlier DOM writes
  // (e.g. react-remove-scroll, DismissableLayer setting body styles).
  const canUseCheckVisibility =
    typeof container.checkVisibility === 'function' &&
    container.checkVisibility({ checkVisibilityCSS: true });

  for (const element of elements) {
    const hidden = canUseCheckVisibility
      ? !element.checkVisibility({ checkVisibilityCSS: true })
      : isHidden(element, { upTo: container });
    // we stop checking if it's hidden at the `container` level (excluding)
    if (!hidden) {
      return element;
    }
  }
}

export function isVisible(element: HTMLElement) {
  return element.checkVisibility?.({ checkVisibilityCSS: true }) ?? !isHidden(element, {});
}

export function isHidden(node: HTMLElement, { upTo }: { upTo?: HTMLElement | undefined }) {
  const ownerWindow = getOwnerWindow(node);
  if (ownerWindow.getComputedStyle(node).visibility === 'hidden') {
    return true;
  }
  while (node) {
    // we stop at `upTo` (excluding it)
    if (upTo !== undefined && node === upTo) {
      return false;
    }
    if (ownerWindow.getComputedStyle(node).display === 'none') {
      return true;
    }
    node = node.parentElement as HTMLElement;
  }
  return false;
}

type RadixComponentName =
  | 'accessible-icon'
  | 'accordion'
  | 'alert-dialog'
  | 'aspect-ratio'
  | 'avatar'
  | 'checkbox'
  | 'collapsible'
  | 'context-menu'
  | 'dialog'
  | 'dropdown-menu'
  | 'form'
  | 'hover-card'
  | 'label'
  | 'menubar'
  | 'navigation-menu'
  | 'one-time-password-field'
  | 'password-toggle-field'
  | 'popover'
  | 'progress'
  | 'radio-group'
  | 'scroll-area'
  | 'select'
  | 'separator'
  | 'slider'
  | 'switch'
  | 'tabs'
  | 'toast'
  | 'toggle'
  | 'toggle-group'
  | 'toolbar'
  | 'tooltip'
  | 'visually-hidden';

export function getRadixDataAttributes<C extends RadixComponentName, P extends string = string>(
  component: C,
  part: P,
) {
  return {
    [`data-radix-${component + '-' + part}`]: '',
  };
}

export function queryRadixElement<
  C extends RadixComponentName,
  P extends string = string,
  T extends Element = Element,
>(component: C, part: P, element: Element | undefined | null): T | null {
  if (!element) {
    return null;
  }
  return element.querySelector<T>(`[data-radix-${component}-${part}]`);
}

export function closestRadixElement<
  C extends RadixComponentName,
  P extends string = string,
  T extends Element = Element,
>(component: C, part: P, element: Element | undefined | null): T | null {
  if (!element) {
    return null;
  }
  return element.closest<T>(`[data-radix-${component}-${part}]`);
}
