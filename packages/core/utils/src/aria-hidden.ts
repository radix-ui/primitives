/**
 * Fork of `aria-hidden`
 *
 * MIT License
 * Copyright (c) 2017 Anton Korzunov
 */

import { IS_DEVELOPMENT } from '@radix-ui/utils/is-development';

type Undo = () => void;

/**
 * Undoes the call that returned it when invoked.
 */
type HiddenOthers = Undo & {
  /**
   * Keeps `element`, added after the call ran, exposed if it was placed inside
   * a node the call hid. Returns a function to call while `element` is still
   * connected (eg. in a layout effect cleanup) that hides the node again once
   * `element` has been removed.
   */
  keep(element: Element): Undo;
};

type DomParentNode = Element | ShadowRoot;

let counterMap = /* @__PURE__ */ new WeakMap<Element, number>();
let uncontrolledNodes = /* @__PURE__ */ new WeakMap<Element, boolean>();
let lockCount = /* @__PURE__ */ 0;
const markerMap = /* @__PURE__ */ new Map<string, WeakMap<Element, number>>();

// Elements that are never rendered and are not in the accessibility tree, so
// marking them is wasted work.
//
// See https://html.spec.whatwg.org/multipage/rendering.html#hidden-elements
const SKIPPED_ELEMENTS = new Set([
  //
  'link',
  'meta',
  'noscript',
  'script',
  'style',
  'template',
]);

// Elements (and their ancestors) matching this selector are never hidden.
// `aria-live` regions are preserved so announcements still reach assistive
// technology. `data-radix-aria-hidden-exclude` lets components opt out
// explicitly, and must stay stable since different versions of Radix may share
// a page.
//
// TODO(2.0): Only exclude `aria-live` elements that are not set to "off" since
// these are not live regions. Some users have used this as a workaround and we
// don't want to break their apps.
const EXCLUDED_SELECTOR = '[aria-live], [data-radix-aria-hidden-exclude]';

// Like the attribute, these event names must stay stable across versions
const EXCLUDED_ELEMENT_MOUNT_EVENT = 'radix-aria-hidden-exclude-mount';
const EXCLUDED_ELEMENT_UNMOUNT_EVENT = 'radix-aria-hidden-exclude-unmount';

/**
 * Notifies active `hideOthers`, `inertOthers` and `suppressOthers` calls that
 * an element with `data-radix-aria-hidden-exclude` has mounted after they ran,
 * so it is not left inside a hidden subtree.
 */
function notifyExcludedElementMounted(element: Element): void {
  dispatchEvent(
    element,
    new Event(EXCLUDED_ELEMENT_MOUNT_EVENT, { bubbles: true, composed: true }),
  );
}

/**
 * Notifies active `hideOthers`, `inertOthers` and `suppressOthers` calls that
 * an element with `data-radix-aria-hidden-exclude` is unmounting, so ancestors
 * kept visible on its behalf can be hidden again.
 *
 * Must be called while the element is still connected to the DOM (eg. in a
 * layout effect cleanup) or the notification cannot reach them.
 */
function notifyExcludedElementUnmounting(element: Element): void {
  dispatchEvent(
    element,
    new Event(EXCLUDED_ELEMENT_UNMOUNT_EVENT, { bubbles: true, composed: true }),
  );
}

// A `<form>` exposes its controls as named properties that take precedence over
// built-in ones, so `<input name="children">` replaces `form.children`. DOM
// properties and methods are read from their prototypes so that a form's
// controls cannot shadow them. We cache the native DOM members to avoid
// recomputing them on every call.
//
// - https://html.spec.whatwg.org/multipage/forms.html#the-form-element
// - https://github.com/radix-ui/primitives/issues/4385
let nativeDom: ReturnType<typeof getNativeDomMembers> | undefined;

function getNativeDomMembers() {
  const getNativeGetter = <T, K extends keyof T>(prototype: T, name: K) =>
    Object.getOwnPropertyDescriptor(prototype, name)!.get! as (this: T) => T[K];

  return {
    nodeType: getNativeGetter(Node.prototype, 'nodeType'),
    parentNode: getNativeGetter(Node.prototype, 'parentNode'),
    parentElement: getNativeGetter(Node.prototype, 'parentElement'),
    isConnected: getNativeGetter(Node.prototype, 'isConnected'),
    contains: Node.prototype.contains,
    localName: getNativeGetter(Element.prototype, 'localName'),
    firstElementChild: getNativeGetter(Element.prototype, 'firstElementChild'),
    nextElementSibling: getNativeGetter(Element.prototype, 'nextElementSibling'),
    getAttribute: Element.prototype.getAttribute,
    setAttribute: Element.prototype.setAttribute,
    removeAttribute: Element.prototype.removeAttribute,
    querySelectorAll: Element.prototype.querySelectorAll,
    getElementsByTagName: Element.prototype.getElementsByTagName,
    addEventListener: EventTarget.prototype.addEventListener,
    removeEventListener: EventTarget.prototype.removeEventListener,
    dispatchEvent: EventTarget.prototype.dispatchEvent,
  };
}

function getNativeDom() {
  nativeDom ??= getNativeDomMembers();
  return nativeDom;
}

function isElement(node: Node): node is Element {
  return getNativeDom().nodeType.call(node) === Node.ELEMENT_NODE;
}

function getParentNode(node: Node): ParentNode | null {
  return getNativeDom().parentNode.call(node);
}

function getParentElement(node: Node): Element | null {
  return getNativeDom().parentElement.call(node);
}

function isConnected(node: Node): boolean {
  return getNativeDom().isConnected.call(node);
}

function contains(node: Node, other: Node): boolean {
  return getNativeDom().contains.call(node, other);
}

function getLocalName(element: Element): string {
  return getNativeDom().localName.call(element);
}

function getFirstElementChild(parent: DomParentNode): Element | null {
  // Shadow roots have no named properties, so only elements need the native getter
  return isElement(parent)
    ? getNativeDom().firstElementChild.call(parent)
    : parent.firstElementChild;
}

function getNextElementSibling(element: Element): Element | null {
  return getNativeDom().nextElementSibling.call(element);
}

function getAttribute(element: Element, name: string): string | null {
  return getNativeDom().getAttribute.call(element, name);
}

function setAttribute(element: Element, name: string, value: string): void {
  getNativeDom().setAttribute.call(element, name, value);
}

function removeAttribute(element: Element, name: string): void {
  getNativeDom().removeAttribute.call(element, name);
}

function querySelectorAll(parent: DomParentNode, selectors: string): NodeListOf<Element> {
  // Shadow roots have no named properties, so only elements need the native method
  return isElement(parent)
    ? getNativeDom().querySelectorAll.call(parent, selectors)
    : parent.querySelectorAll(selectors);
}

/**
 * Returns the slots that render light DOM nodes of the shadow host among
 * `root` and the elements inside it.
 */
function getRenderingSlots(root: DomParentNode): Element[] {
  const renderingSlots: Element[] = [];
  const addIfRendering = (slot: Element) => {
    if (
      'assignedNodes' in slot &&
      typeof slot.assignedNodes === 'function' &&
      (slot as HTMLSlotElement).assignedNodes().length > 0
    ) {
      renderingSlots.push(slot);
    }
  };
  if (isElement(root) && getLocalName(root) === 'slot') {
    addIfRendering(root);
  }
  for (
    let child = getFirstElementChild(root);
    child !== null;
    child = getNextElementSibling(child)
  ) {
    if (getLocalName(child) === 'slot') {
      addIfRendering(child);
    }
    for (const slot of getNativeDom().getElementsByTagName.call(child, 'slot')) {
      addIfRendering(slot);
    }
  }
  return renderingSlots;
}

function addEventListener(target: EventTarget, type: string, listener: EventListener): void {
  getNativeDom().addEventListener.call(target, type, listener);
}

function removeEventListener(target: EventTarget, type: string, listener: EventListener): void {
  getNativeDom().removeEventListener.call(target, type, listener);
}

function dispatchEvent(target: EventTarget, event: Event): void {
  getNativeDom().dispatchEvent.call(target, event);
}

function getContainingShadowRoot(node: Node): ShadowRoot | null {
  const parent = getParentNode(node);
  if (!parent) {
    return null;
  }
  if (getNativeDom().nodeType.call(parent) === Node.DOCUMENT_FRAGMENT_NODE) {
    // Detached document fragments have no host
    return (parent as ShadowRoot).host ? (parent as ShadowRoot) : null;
  }
  return getContainingShadowRoot(parent);
}

function unwrapHost(node: Node): Element | null {
  return getContainingShadowRoot(node)?.host ?? null;
}

// The notifications are composed, so `event.target` is retargeted to the shadow
// host of an element inside an open shadow root. Elements inside closed shadow
// roots are left out of the composed path, so their shadow host is used.
function getEventTarget(event: Event): Element {
  return (event.composedPath()[0] ?? event.target) as Element;
}

function getComposedParentElement(node: Element): Element | null {
  const parent = getParentNode(node);
  if (parent && getNativeDom().nodeType.call(parent) === Node.DOCUMENT_FRAGMENT_NODE) {
    return (parent as ShadowRoot).host ?? null;
  }
  return getParentElement(node);
}

/**
 * Returns the node inside `parent` that stands in for `target`: `target`
 * itself, or the host of the outermost shadow root between `target` and `parent`.
 */
function getCorrectedTarget(parent: DomParentNode, target: Element): Element | null {
  let current: Element | null = target;
  while (current) {
    if (contains(parent, current)) {
      return current;
    }
    current = unwrapHost(current);
  }
  return null;
}

/**
 * Returns the shadow roots between `target` and `parent`, innermost first.
 */
function getShadowRootsBetween(parent: DomParentNode, target: Element): ShadowRoot[] {
  const roots: ShadowRoot[] = [];
  let current: Element | null = target;
  while (current && !contains(parent, current)) {
    const shadowRoot = getContainingShadowRoot(current);
    if (!shadowRoot) {
      break;
    }
    roots.push(shadowRoot);
    current = shadowRoot.host;
  }
  return roots;
}

/**
 * Maps each target to the node inside `parent` that stands in for it.
 */
function correctTargets(parent: DomParentNode, targets: Set<Element>): Map<Element, Element> {
  const correctedTargets = new Map<Element, Element>();
  for (const target of targets) {
    const correctedTarget = getCorrectedTarget(parent, target);
    if (correctedTarget) {
      correctedTargets.set(target, correctedTarget);
    } else if (IS_DEVELOPMENT) {
      console.error('aria-hidden', target, 'in not contained inside', parent, '. Doing nothing');
    }
  }

  return correctedTargets;
}

/**
 * Marks everything except given node(or nodes) as aria-hidden
 * @param originalTargets - elements to keep on the page
 * @param parentNode - top element
 * @param markerName - a special attribute to mark every node
 * @param controlAttribute - html Attribute to control
 * @return undo command
 */
function applyAttributeToOthers(
  originalTargets: Set<Element>,
  parentNode: DomParentNode,
  markerName: string,
  controlAttribute: string,
): HiddenOthers {
  const targets = correctTargets(parentNode, originalTargets);

  const markerCounter = markerMap.get(markerName) ?? new WeakMap<Element, number>();
  markerMap.set(markerName, markerCounter);

  const hiddenNodes = new Set<Element>();
  // Nodes left visible because they lead to a kept target. Entries inside a
  // node that is hidden again go stale, so hidden ancestors take precedence.
  const visibleAncestors = new WeakSet<Node>();
  // Kept elements mapped to the node inside `parentNode` that stands in for
  // them. A kept element is keyed by itself rather than by its shadow host, so
  // that it is released when it is removed even though the host remains.
  const keptTargets = new Map<Element, Element>(targets);
  for (const target of querySelectorAll(parentNode, EXCLUDED_SELECTOR)) {
    keptTargets.set(target, target);
  }
  const shadowRoots = new Set<ShadowRoot>();
  for (const [target, correctedTarget] of targets) {
    if (correctedTarget === target) {
      continue;
    }
    visibleAncestors.add(correctedTarget);
    // Everything inside a kept element stays exposed, including shadow roots
    if (!isInsideKeptElement(correctedTarget)) {
      // Walk outermost first so we stop before entering any shadow root whose host is inside a kept element
      for (const shadowRoot of getShadowRootsBetween(parentNode, target).reverse()) {
        if (isInsideKeptElement(shadowRoot.host)) {
          break;
        }
        shadowRoots.add(shadowRoot);
        keepExcludedElementsInShadowRoot(shadowRoot, correctedTarget);
      }
    }
  }

  let elementsToKeep = new Set<Node>();
  let elementsToStop = new Set<Node>();
  let isReleased = false;

  hideOutsideKeptTargets(parentNode, keptTargets.values());
  for (const shadowRoot of shadowRoots) {
    hideInsideShadowRoot(shadowRoot);
  }
  lockCount++;

  addEventListener(parentNode, EXCLUDED_ELEMENT_MOUNT_EVENT, handleExcludedElementMount);
  addEventListener(parentNode, EXCLUDED_ELEMENT_UNMOUNT_EVENT, handleExcludedElementUnmount);

  const undo = () => {
    isReleased = true;
    removeEventListener(parentNode, EXCLUDED_ELEMENT_MOUNT_EVENT, handleExcludedElementMount);
    removeEventListener(parentNode, EXCLUDED_ELEMENT_UNMOUNT_EVENT, handleExcludedElementUnmount);
    for (const node of hiddenNodes) {
      unhideNode(node);
    }

    lockCount--;

    if (!lockCount) {
      // clear
      counterMap = new WeakMap();
      uncontrolledNodes = new WeakMap();
      markerMap.clear();
    }
  };

  return Object.assign(undo, {
    keep(element: Element): Undo {
      if (!isReleased) {
        keepAddedElement(element);
      }
      return () => releaseRemovedElement(element);
    },
  });

  function hideOutsideKeptTargets(root: DomParentNode, targetsToKeep: Iterable<Element>) {
    elementsToKeep = new Set();
    elementsToStop = new Set(keptTargets.keys());
    for (const target of targetsToKeep) {
      keep(target);
    }
    deep(root);
    elementsToKeep.clear();
    elementsToStop.clear();
  }

  // `deep` does not descend into shadow roots, so the shadow host of a kept
  // element stands in for it, and the shadow root is walked separately from the
  // kept elements inside it. Excluded elements inside it are kept along with
  // the host, independently of the element that exposed it.
  function keepExcludedElementsInShadowRoot(shadowRoot: ShadowRoot, standIn: Element) {
    visibleAncestors.add(shadowRoot.host);
    for (const element of querySelectorAll(shadowRoot, EXCLUDED_SELECTOR)) {
      if (!keptTargets.has(element)) {
        keptTargets.set(element, standIn);
      }
    }
  }

  // Slots that render light DOM nodes are kept so that the kept nodes among
  // them are not hidden, but do not keep the shadow host exposed themselves
  function hideInsideShadowRoot(shadowRoot: ShadowRoot) {
    const targetsInShadowRoot = getRenderingSlots(shadowRoot);
    for (const target of keptTargets.keys()) {
      const corrected = getCorrectedTarget(shadowRoot, target);
      if (corrected) {
        targetsInShadowRoot.push(corrected);
      }
    }
    hideOutsideKeptTargets(shadowRoot, targetsInShadowRoot);
  }

  function containsRenderingSlot(shadowRoot: ShadowRoot | null, node: Element) {
    return shadowRoot !== null && contains(shadowRoot, node) && getRenderingSlots(node).length > 0;
  }

  function isInsideKeptElement(node: Element) {
    for (const target of keptTargets.keys()) {
      if (contains(target, node)) {
        return true;
      }
    }
    return false;
  }

  function hideNode(node: Element) {
    const attr = getAttribute(node, controlAttribute);
    // `inert` is a boolean attribute, so `inert="false"` is still inert
    const alreadyHidden =
      controlAttribute === 'inert' ? attr !== null : attr !== null && attr !== 'false';
    const counterValue = (counterMap.get(node) || 0) + 1;
    const markerValue = (markerCounter.get(node) || 0) + 1;

    counterMap.set(node, counterValue);
    markerCounter.set(node, markerValue);
    hiddenNodes.add(node);

    if (counterValue === 1 && alreadyHidden) {
      uncontrolledNodes.set(node, true);
    }

    if (markerValue === 1) {
      setAttribute(node, markerName, 'true');
    }

    if (!alreadyHidden) {
      setAttribute(node, controlAttribute, 'true');
    }
  }

  function unhideNode(node: Element) {
    const counterValue = counterMap.get(node)! - 1;
    const markerValue = markerCounter.get(node)! - 1;

    counterMap.set(node, counterValue);
    markerCounter.set(node, markerValue);
    hiddenNodes.delete(node);

    if (!counterValue) {
      if (!uncontrolledNodes.has(node)) {
        removeAttribute(node, controlAttribute);
      }

      uncontrolledNodes.delete(node);
    }

    if (!markerValue) {
      removeAttribute(node, markerName);
    }
  }

  function containsKeptTarget(node: Element) {
    for (const [target, correctedTarget] of keptTargets) {
      if (
        contains(node, target) ||
        (correctedTarget !== target &&
          (contains(node, correctedTarget) || getCorrectedTarget(node, target) !== null))
      ) {
        return true;
      }
    }
    return false;
  }

  // `deep` never descends into the nodes it hides, so an element that mounts
  // later has at most one hidden ancestor, and nothing beneath that ancestor
  // was hidden by this call. Revealing it and hiding the siblings along the
  // path to the element avoids walking the rest of the tree again.
  //
  // An element with no hidden ancestor is still tracked if it is inside a node
  // this call left visible, since that node may be hidden once the kept target
  // it leads to unmounts (eg. a viewport replaced by a remounted one). Anything
  // else was added after this call ran and is left alone.
  //
  function handleExcludedElementMount(event: Event) {
    keepAddedElement(getEventTarget(event));
  }

  function handleExcludedElementUnmount(event: Event) {
    releaseRemovedElement(getEventTarget(event));
  }

  function keepAddedElement(element: Element) {
    if (keptTargets.has(element)) {
      return;
    }

    const correctedTarget = getCorrectedTarget(parentNode, element);
    if (!correctedTarget) {
      return;
    }

    let hiddenAncestor: Element | null = null;
    let isInsideVisibleAncestor = false;
    let node: Element | null = element;
    while (node) {
      if (hiddenNodes.has(node)) {
        hiddenAncestor = node;
        break;
      }
      if (visibleAncestors.has(node)) {
        isInsideVisibleAncestor = true;
      }
      node = getParentElementInside(node);
    }

    if (!hiddenAncestor && !isInsideVisibleAncestor) {
      return;
    }

    keptTargets.set(element, correctedTarget);
    if (correctedTarget !== element) {
      visibleAncestors.add(correctedTarget);
    }
    if (!hiddenAncestor) {
      return;
    }

    unhideNode(hiddenAncestor);
    if (contains(hiddenAncestor, element)) {
      const isInsideShadowRoot = getContainingShadowRoot(hiddenAncestor) !== null;
      hideOutsideKeptTargets(hiddenAncestor, [
        element,
        ...(isInsideShadowRoot ? getRenderingSlots(hiddenAncestor) : []),
      ]);
      return;
    }

    // The hidden ancestor is a shadow host or above it
    const ancestorTarget = getCorrectedTarget(hiddenAncestor, element);
    const elementShadowRoots = getShadowRootsBetween(hiddenAncestor, element);
    for (const shadowRoot of elementShadowRoots) {
      keepExcludedElementsInShadowRoot(shadowRoot, correctedTarget);
    }
    if (ancestorTarget) {
      const isInsideShadowRoot = getContainingShadowRoot(hiddenAncestor) !== null;
      hideOutsideKeptTargets(hiddenAncestor, [
        ancestorTarget,
        ...(isInsideShadowRoot ? getRenderingSlots(hiddenAncestor) : []),
      ]);
    }
    for (const shadowRoot of elementShadowRoots) {
      hideInsideShadowRoot(shadowRoot);
    }
  }

  function releaseRemovedElement(element: Element) {
    const correctedTarget = keptTargets.get(element);
    if (!correctedTarget) {
      return;
    }

    // The element is still connected when it notifies us, so its ancestors must
    // be collected now and acted on once it has been removed. They include its
    // shadow host, which stays connected and may need to be hidden again.
    const ancestors: Element[] = [];
    let ancestor = getParentElementInside(element);
    while (ancestor) {
      ancestors.push(ancestor);
      ancestor = getParentElementInside(ancestor);
    }
    const elementShadowRoots =
      correctedTarget === element ? [] : getShadowRootsBetween(parentNode, element);

    queueMicrotask(() => {
      // Still connected if it was remounted in place (eg. in StrictMode)
      if (isReleased || isConnected(element)) {
        return;
      }

      keptTargets.delete(element);
      // Excluded elements inside a shadow root do not notify when they are
      // removed (eg. along with the element), but keep their shadow host
      // exposed
      for (const [target, correctedTarget] of keptTargets) {
        if (correctedTarget !== target && !isConnected(target)) {
          keptTargets.delete(target);
        }
      }

      // The highest ancestor that no longer leads to a kept target is the node
      // `deep` would have hidden had the element never been there
      let nodeToHide: Element | null = null;
      for (const ancestor of ancestors) {
        // Removed along with the element
        if (!isConnected(ancestor)) {
          continue;
        }
        if (containsKeptTarget(ancestor) || isInsideKeptElement(ancestor)) {
          break;
        }
        const ancestorShadowRoot = getContainingShadowRoot(ancestor);
        if (
          visibleAncestors.has(ancestor) &&
          !containsRenderingSlot(ancestorShadowRoot, ancestor)
        ) {
          nodeToHide = ancestor;
        }
      }

      if (!nodeToHide) {
        return;
      }

      // Nodes hidden inside shadow roots are not found by `contains`
      const hiddenShadowRoots = elementShadowRoots.filter(
        (sr) => getCorrectedTarget(nodeToHide, sr.host) !== null,
      );
      for (const node of hiddenNodes) {
        if (contains(nodeToHide, node) || hiddenShadowRoots.some((sr) => contains(sr, node))) {
          unhideNode(node);
        }
      }
      hideNode(nodeToHide);
    });
  }

  // Steps out of shadow roots inside `parentNode` but not out of `parentNode`,
  // which may itself be a shadow root
  function getParentElementInside(node: Element): Element | null {
    return getParentNode(node) === parentNode ? null : getComposedParentElement(node);
  }

  function keep(el: Node | null) {
    if (!el || elementsToKeep.has(el)) {
      return;
    }

    elementsToKeep.add(el);
    keep(getParentNode(el));
  }

  function deep(parent: DomParentNode | null) {
    if (!parent || elementsToStop.has(parent)) {
      return;
    }

    visibleAncestors.add(parent);
    for (
      let node = getFirstElementChild(parent);
      node !== null;
      node = getNextElementSibling(node)
    ) {
      if (SKIPPED_ELEMENTS.has(getLocalName(node))) {
        continue;
      }

      if (elementsToKeep.has(node)) {
        deep(node);
      } else {
        try {
          hideNode(node);
        } catch (e) {
          if (IS_DEVELOPMENT) {
            console.error('aria-hidden: cannot operate on ', node, e);
          }
        }
      }
    }
  }
}

/**
 * Marks everything except given nodes as aria-hidden
 *
 * @param originalTargets - elements to keep on the page
 * @param parentNode - top element
 * @param markerName - a special attribute to mark every node
 * @return undo command
 */
function hideOthers(
  originalTargets: Set<Element>,
  parentNode: DomParentNode,
  markerName = 'data-aria-hidden',
): HiddenOthers {
  return applyAttributeToOthers(originalTargets, parentNode, markerName, 'aria-hidden');
}

/**
 * Marks everything except given nodes as inert
 *
 * @param originalTargets - elements to keep on the page
 * @param parentNode - top element
 * @param markerName - a special attribute to mark every node
 * @return undo command
 */
function inertOthers(
  originalTargets: Set<Element>,
  parentNode: DomParentNode,
  markerName = 'data-inert-ed',
): HiddenOthers {
  return applyAttributeToOthers(originalTargets, parentNode, markerName, 'inert');
}

function supportsInert(): boolean {
  return typeof HTMLElement !== 'undefined' && HTMLElement.prototype.hasOwnProperty('inert');
}

/**
 * Automatic function to "suppress" DOM elements - _hide_ or _inert_ in the best
 * possible way.
 *
 * @param originalTargets - elements to keep on the page
 * @param parentNode - top element
 * @param markerName - a special attribute to mark every node
 * @return undo command
 */
function suppressOthers(
  originalTargets: Set<Element>,
  parentNode: DomParentNode,
  markerName = 'data-suppressed',
): HiddenOthers {
  return (supportsInert() ? inertOthers : hideOthers)(originalTargets, parentNode, markerName);
}

export {
  hideOthers,
  inertOthers,
  notifyExcludedElementMounted,
  notifyExcludedElementUnmounting,
  supportsInert,
  suppressOthers,
};
export type { HiddenOthers, Undo };
