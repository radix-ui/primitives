import * as React from 'react';
import { useComposedRefs } from '@radix-ui/react-compose-refs';
import { Primitive } from '@radix-ui/react-primitive';
import { useCallbackRef } from '@radix-ui/utils/react/use-callback-ref';
import { arrayRemove } from '@radix-ui/utils/array';
import {
  getNextTabbableCandidates,
  getOwnerDocument,
  getOwnerWindow,
  getRootActiveElement,
  getTabbableCandidates,
  getTabbableEdges,
  isInSameRadioGroup,
  isRadioInputElement,
  isVisible,
} from '@radix-ui/utils/dom';

const AUTOFOCUS_ON_MOUNT = 'focusScope.autoFocusOnMount';
const AUTOFOCUS_ON_UNMOUNT = 'focusScope.autoFocusOnUnmount';
const EVENT_OPTIONS = { bubbles: false, cancelable: true };

/**
 * Lets a scope nested in another one's React tree wait for its parent to mount
 * before mounting itself. Effects run from the inside out, so when both mount
 * in the same commit the nested scope would otherwise auto-focus first and then
 * lose focus (and its place at the top of the stack) to its parent.
 *
 * See: https://github.com/radix-ui/primitives/issues/4383
 */
interface FocusScopeMountState {
  isMounted: boolean;
  pendingNestedMounts: Set<(parentMount: ParentMount) => void>;
}

interface ParentMount {
  /**
   * The focused element before the outermost scope mounting along with this one
   * auto-focused.
   */
  focusedElementBeforeMount: HTMLElement | null;
}

const ParentFocusScopeContext = React.createContext<FocusScopeMountState | null>(null);
ParentFocusScopeContext.displayName = 'ParentFocusScopeContext';

const TabBoundaryContext = React.createContext<HTMLElement | null>(null);
TabBoundaryContext.displayName = 'FocusScopeTabBoundaryContext';

/* -------------------------------------------------------------------------------------------------
 * FocusScope
 * -----------------------------------------------------------------------------------------------*/

type FocusScopeElement = React.ComponentRef<typeof Primitive.div>;
type PrimitiveDivProps = React.ComponentPropsWithoutRef<typeof Primitive.div>;
interface FocusScopeProps extends PrimitiveDivProps {
  /**
   * When `true`, tabbing from last item will focus first tabbable
   * and shift+tab from first item will focus last tababble.
   * @defaultValue false
   */
  loop?: boolean | undefined;

  /**
   * When `true`, focus cannot escape the focus scope via keyboard,
   * pointer, or a programmatic focus.
   * @defaultValue false
   */
  trapped?: boolean | undefined;

  /**
   * A list of nodes that should be treated as part of the focus scope even
   * though they don't live within the scope's DOM subtree (eg. portalled
   * content of a nested, non-modal layer). When the scope is `trapped`, focus
   * is allowed to move into these branches without being reclaimed.
   *
   * See: https://github.com/radix-ui/primitives/issues/3423
   */
  branches?: HTMLElement[] | undefined;

  /**
   * Event handler called when auto-focusing on mount.
   * Can be prevented.
   */
  onMountAutoFocus?: { bivarianceHack(event: Event): void }['bivarianceHack'] | undefined;

  /**
   * Event handler called when auto-focusing on unmount.
   * Can be prevented.
   */
  onUnmountAutoFocus?: { bivarianceHack(event: Event): void }['bivarianceHack'] | undefined;
}

const FocusScope = /* @__PURE__ */ React.forwardRef<FocusScopeElement, FocusScopeProps>(
  function FocusScope(props, forwardedRef) {
    const {
      loop = false,
      trapped = false,
      branches,
      onMountAutoFocus: onMountAutoFocusProp,
      onUnmountAutoFocus: onUnmountAutoFocusProp,
      ...scopeProps
    } = props;
    const [container, setContainer] = React.useState<HTMLElement | null>(null);
    const onMountAutoFocus = useCallbackRef(onMountAutoFocusProp);
    const onUnmountAutoFocus = useCallbackRef(onUnmountAutoFocusProp);
    const lastFocusedElementRef = React.useRef<HTMLElement | null>(null);
    const unmountTimerRef = React.useRef<number | undefined>(undefined);
    const composedRefs = useComposedRefs(forwardedRef, setContainer);

    // Keep the latest branches in a ref so the trap effect below doesn't need
    // to resubscribe its listeners whenever the branch list updates. We sync it
    // in the commit phase to stay safe under concurrent rendering, where a
    // render can be discarded or replayed. The trap's focus event handlers only
    // run in response to user interaction (well after commit), so reading the
    // ref from them always sees the committed branch list.
    const branchesRef = React.useRef(branches);
    React.useEffect(() => {
      branchesRef.current = branches;
    });
    const isTargetInScope = React.useCallback(
      (target: EventTarget | null) => {
        if (!target) {
          return false;
        }

        if (container?.contains(target as Node)) {
          return true;
        }

        const branches = branchesRef.current;
        if (!branches) {
          return false;
        }

        return branches.some((branch) => branch.contains(target as Node));
      },
      [container],
    );

    const focusScope = React.useRef<FocusScopeAPI>({
      paused: false,
      pause() {
        this.paused = true;
      },
      resume() {
        this.paused = false;
      },
    }).current;

    const parentTabBoundary = React.useContext(TabBoundaryContext);
    const parentMountState = React.useContext(ParentFocusScopeContext);
    const mountState = React.useRef<FocusScopeMountState>({
      isMounted: false,
      pendingNestedMounts: new Set(),
    }).current;

    // Takes care of trapping focus if focus is moved outside programmatically for example
    React.useEffect(() => {
      if (!trapped || !container) {
        return;
      }

      const scopeContainer = container;
      const ownerDocument = getOwnerDocument(scopeContainer);
      const ownerWindow = getOwnerWindow(scopeContainer);
      let hasPendingFocusRecovery = false;

      // Guards the synchronous focus restoration below against re-entrancy:
      // focusing the last focused element can synchronously trigger focus
      // events of its own (for example via a blur handler on the element
      // losing focus that refocuses itself), which would otherwise restore
      // focus again, unboundedly. Events caused by the restoration itself
      // are ignored so the trap wins in a single bounded pass.
      let isRestoringFocus = false;
      function restoreFocus() {
        if (isRestoringFocus) {
          return;
        }
        isRestoringFocus = true;
        try {
          focus(lastFocusedElementRef.current, { select: true });
        } finally {
          isRestoringFocus = false;
        }
      }

      // Focus events from inside a shadow root also reach the document, where
      // they are retargeted to the shadow host
      const eventsHandledInRoot = new WeakSet<Event>();

      function handleFocusIn(event: Event) {
        eventsHandledInRoot.add(event);
        if (focusScope.paused || !container) {
          return;
        }

        const target = event.target as HTMLElement | null;
        if (isTargetInScope(target)) {
          hasPendingFocusRecovery = false;
          lastFocusedElementRef.current = target;
        } else {
          restoreFocus();
        }
      }

      function handleFocusOut(event: Event) {
        if (focusScope.paused || !container) {
          return;
        }

        const relatedTarget = (event as FocusEvent).relatedTarget;

        // A `focusout` event with a `null` `relatedTarget` will happen in at
        // least two cases:
        // 1. When the user switches app/tabs/windows/the browser itself loses
        //    focus.
        // 2. In Google Chrome, when the focused element is removed from the
        //    DOM.
        //
        // We let the browser do its thing here because:
        // 1. The browser already keeps a memory of what's focused for when
        //    the page gets refocused.
        // 2. In Google Chrome, if we try to focus the deleted focused element
        //    (as per below), it throws the CPU to 100%, so we avoid doing
        //    anything for this reason here too.
        if (relatedTarget === null) {
          return;
        }

        // If the focus has moved to an actual legitimate element
        // (`relatedTarget !== null`) that is outside the container (and any
        // registered branches), we move focus to the last valid focused
        // element inside.
        if (!isTargetInScope(relatedTarget)) {
          restoreFocus();
        }
      }

      // When the focused element gets removed from the DOM, browsers move
      // focus back to the document.body. In this case, we move focus to the
      // container to keep focus trapped. Wait for the document to regain
      // focus so an iframe does not take focus from another pane.
      function handleMutations(mutations: MutationRecord[]) {
        if (getRootActiveElement(scopeContainer) !== ownerDocument.body) {
          return;
        }

        // The body is also the active element while focus is moving between
        // two elements. An active scope can use its last focused element to
        // distinguish that transition from lost focus. A paused scope may
        // still remember a mounted trigger after a nested scope unmounts.
        //
        // See: https://github.com/radix-ui/primitives/issues/2436
        if (!focusScope.paused && isTargetInScope(lastFocusedElementRef.current)) {
          return;
        }

        if (mutations.some((mutation) => mutation.removedNodes.length > 0)) {
          hasPendingFocusRecovery = true;
          recoverFocus();
        }
      }

      function recoverFocus() {
        if (!hasPendingFocusRecovery || focusScope.paused || !ownerDocument.hasFocus()) {
          return;
        }
        hasPendingFocusRecovery = false;
        if (getRootActiveElement(scopeContainer) === ownerDocument.body) {
          focus(scopeContainer);
        }
      }

      // Focus moving outside of a shadow root, for example from a branch in
      // the document to another element in the document, never reaches it
      function handleDocumentFocusIn(event: Event) {
        if (!eventsHandledInRoot.has(event)) {
          handleFocusIn(event);
        }
      }

      // Focus events that stay inside a shadow root don't reach the document,
      // so we listen on the root the container is rendered in
      const rootNode = getRootNode(scopeContainer);
      rootNode.addEventListener('focusin', handleFocusIn);
      rootNode.addEventListener('focusout', handleFocusOut);
      if (rootNode !== ownerDocument) {
        ownerDocument.addEventListener('focusin', handleDocumentFocusIn);
      }
      ownerWindow.addEventListener('focus', recoverFocus);
      focusScope.recoverFocus = recoverFocus;
      const mutationObserver = new MutationObserver(handleMutations);
      mutationObserver.observe(scopeContainer, { childList: true, subtree: true });

      return () => {
        rootNode.removeEventListener('focusin', handleFocusIn);
        rootNode.removeEventListener('focusout', handleFocusOut);
        ownerDocument.removeEventListener('focusin', handleDocumentFocusIn);
        ownerWindow.removeEventListener('focus', recoverFocus);
        focusScope.recoverFocus = undefined;
        mutationObserver.disconnect();
      };
    }, [trapped, container, focusScope, isTargetInScope]);

    React.useEffect(() => {
      let unmount: (() => void) | undefined;

      function mount(parentMount?: ParentMount) {
        // Scopes mounting with their parent judge focus by where it was before
        // the parent auto-focused, which may have moved it into them
        const focusedElementBeforeMount = parentMount
          ? parentMount.focusedElementBeforeMount
          : (getRootActiveElement(container ?? getOwnerDocument(container)) as HTMLElement | null);
        if (container) {
          unmount = mountFocusScope(container, focusedElementBeforeMount, Boolean(parentMount));
        }
        mountState.isMounted = true;
        for (const mountNestedScope of mountState.pendingNestedMounts) {
          mountNestedScope({ focusedElementBeforeMount });
        }
        mountState.pendingNestedMounts.clear();
      }

      function mountFocusScope(
        container: HTMLElement,
        focusedElementBeforeMount: HTMLElement | null,
        isMountingWithParent: boolean,
      ) {
        // Suspense can reconnect this scope before its previous cleanup timer has run.
        window.clearTimeout(unmountTimerRef.current);
        unmountTimerRef.current = undefined;
        focusScopesStack.add(focusScope);
        const focusedElement = getRootActiveElement(container) as HTMLElement | null;
        const hasFocusedCandidate = container.contains(focusedElementBeforeMount);
        const previouslyFocusedElement = container.contains(focusedElement)
          ? focusedElementBeforeMount
          : focusedElement;

        if (!hasFocusedCandidate) {
          const mountEvent = new CustomEvent(AUTOFOCUS_ON_MOUNT, EVENT_OPTIONS);
          container.addEventListener(AUTOFOCUS_ON_MOUNT, onMountAutoFocus);
          container.dispatchEvent(mountEvent);
          if (!mountEvent.defaultPrevented) {
            focusFirst(removeLinks(getTabbableCandidates(container)), { select: true });
            if (
              getRootActiveElement(container) === focusedElement &&
              !container.contains(focusedElement)
            ) {
              focus(container);
            }
          }
        }

        // When auto-focus leaves focus in the parent that mounted alongside
        // this scope, the parent keeps trapping it until focus moves in here
        const ownerDocument = getOwnerDocument(container);
        const rootNode = getRootNode(container);
        let stopWaitingForFocus: (() => void) | undefined;
        if (isMountingWithParent && !isTargetInScope(getRootActiveElement(container))) {
          focusScopesStack.remove(focusScope);
          focusScope.pause();

          // Captured so the parent's trap sees this scope as active by the time
          // it handles the same event. Browsers dispatch `focusout` before
          // `focusin`, and the parent's trap reclaims focus on the former.
          const activate = () => {
            stopWaitingForFocus?.();
            focusScopesStack.add(focusScope);
          };
          const handleFocusOut = (event: Event) => {
            if (isTargetInScope((event as FocusEvent).relatedTarget)) {
              activate();
            }
          };
          const handleFocusIn = (event: Event) => {
            if (isTargetInScope(event.target)) {
              activate();
            }
          };
          rootNode.addEventListener('focusout', handleFocusOut, { capture: true });
          rootNode.addEventListener('focusin', handleFocusIn, { capture: true });
          stopWaitingForFocus = () => {
            rootNode.removeEventListener('focusout', handleFocusOut, { capture: true });
            rootNode.removeEventListener('focusin', handleFocusIn, { capture: true });
            stopWaitingForFocus = undefined;
          };
        }

        return () => {
          stopWaitingForFocus?.();
          container.removeEventListener(AUTOFOCUS_ON_MOUNT, onMountAutoFocus);
          const UnmountEvent = CustomEvent;

          // We hit a react bug (fixed in v17) with focusing in unmount.
          // We need to delay the focus a little to get around it for now.
          // See: https://github.com/facebook/react/issues/17894
          unmountTimerRef.current = window.setTimeout(() => {
            unmountTimerRef.current = undefined;
            const unmountEvent = new UnmountEvent(AUTOFOCUS_ON_UNMOUNT, EVENT_OPTIONS);
            container.addEventListener(AUTOFOCUS_ON_UNMOUNT, onUnmountAutoFocus);
            container.dispatchEvent(unmountEvent);
            if (!unmountEvent.defaultPrevented) {
              focus(previouslyFocusedElement ?? ownerDocument.body, { select: true });
            }
            // we need to remove the listener after we `dispatchEvent`
            container.removeEventListener(AUTOFOCUS_ON_UNMOUNT, onUnmountAutoFocus);

            focusScopesStack.remove(focusScope);
          }, 0);
        };
      }

      if (parentMountState && !parentMountState.isMounted) {
        parentMountState.pendingNestedMounts.add(mount);
      } else {
        mount();
      }

      return () => {
        parentMountState?.pendingNestedMounts.delete(mount);
        mountState.isMounted = false;
        unmount?.();
      };
    }, [
      container,
      onMountAutoFocus,
      onUnmountAutoFocus,
      focusScope,
      mountState,
      parentMountState,
      isTargetInScope,
    ]);

    // Takes care of looping focus (when tabbing whilst at the edges)
    const handleKeyDown = React.useCallback(
      (event: React.KeyboardEvent) => {
        if (!loop && !trapped) return;
        if (focusScope.paused) return;

        // A Tab pressed while an IME composition is open can belong to the input method (some
        // use it to pick a suggestion), so it must not move focus and end the composition.
        if (event.nativeEvent.isComposing || event.keyCode === 229) {
          return;
        }

        const isTabKey = event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey;
        const container = event.currentTarget as HTMLElement;
        const focusedElement = getRootActiveElement(container);

        if (isTabKey && focusedElement) {
          const [first, last] = getTabbableEdges(container);
          const hasTabbableElementsInside = first && last;

          // we can only wrap focus if we have tabbable edges
          if (!hasTabbableElementsInside) {
            if (focusedElement === container) event.preventDefault();
          } else {
            const edge = event.shiftKey ? first : last;
            const oppositeEdge = event.shiftKey ? last : first;
            let isAtEdge = focusedElement === edge;

            if (
              !isAtEdge &&
              container.contains(focusedElement) &&
              (isRadioInputElement(focusedElement) || isRadioInputElement(edge))
            ) {
              const candidates = getTabbableCandidates(container, { position: focusedElement });
              const nextCandidates = getNextTabbableCandidates(
                event.shiftKey ? candidates.reverse() : candidates,
                focusedElement,
              ).filter(isVisible);
              const [nextCandidate] = nextCandidates;

              if (!nextCandidate) {
                // Tab leaves a native radio group from any of its radios, so the
                // focused one can be the last stop without being the edge itself
                isAtEdge = isRadioInputElement(focusedElement);
              } else if (isRestOfRadioGroup(nextCandidates, candidates)) {
                // Browsers may skip these radios as focus was in their group
                // already, which would leave the scope
                event.preventDefault();
                focus(nextCandidate, { preventScroll: false });
              }
            }

            if (isAtEdge) {
              event.preventDefault();
              if (loop) {
                focus(oppositeEdge, { select: true, preventScroll: false });
              }
            }
          }
        }
      },
      [loop, trapped, focusScope.paused],
    );

    return (
      <ParentFocusScopeContext.Provider value={mountState}>
        <TabBoundaryContext.Provider value={loop || trapped ? container : parentTabBoundary}>
          <Primitive.div
            tabIndex={-1}
            {...scopeProps}
            ref={composedRefs}
            onKeyDown={handleKeyDown}
          />
        </TabBoundaryContext.Provider>
      </ParentFocusScopeContext.Provider>
    );
  },
);

/**
 * Returns the container of the nearest ancestor scope that loops or traps
 * focus. That scope is paused while a nested one is active, so a nested layer
 * that moves focus itself needs to keep it inside this container.
 */
function useFocusScopeTabBoundary() {
  return React.useContext(TabBoundaryContext);
}

/* -------------------------------------------------------------------------------------------------
 * FocusScope branch registry
 * -----------------------------------------------------------------------------------------------*/

/**
 * Lets portalled content that is a React descendant of a (modal) layer — but rendered outside of
 * that layer's DOM subtree — register itself as a "branch" of the layer's focus scope.
 *
 * A modal container (eg. `Dialog`) creates a registry via `useFocusScopeBranchRegistry`, renders a
 * `FocusScopeBranchProvider` around its children, and passes the collected `nodes` to its trapped
 * `FocusScope` (so focus isn't reclaimed from the branch) and, if applicable, to its `RemoveScroll`
 * `shards` (so the branch remains scrollable). Nested layers (eg. a non-modal `Popover`) register
 * their content node with `useFocusScopeBranch`.
 *
 * See: https://github.com/radix-ui/primitives/issues/3423
 */
interface FocusScopeBranchRegistry {
  add: (node: HTMLElement) => void;
  remove: (node: HTMLElement) => void;
}

const FocusScopeBranchContext = React.createContext<FocusScopeBranchRegistry | null>(null);

interface FocusScopeBranchProviderProps {
  /**
   * The registry nested layers should register themselves with. When nullish the provider is
   * transparent, letting nested layers register against the next registry up the tree instead. This
   * is the case for layers that don't trap focus or lock scroll, which have nothing to host.
   */
  registry: FocusScopeBranchRegistry | null | undefined;
  children?: React.ReactNode | undefined;
}

function FocusScopeBranchProvider({ registry, children }: FocusScopeBranchProviderProps) {
  if (!registry) {
    return children;
  }
  return (
    <FocusScopeBranchContext.Provider value={registry}>{children}</FocusScopeBranchContext.Provider>
  );
}

function useFocusScopeBranchRegistry() {
  const [nodes, setNodes] = React.useState<HTMLElement[]>([]);
  const registry = React.useMemo<FocusScopeBranchRegistry>(
    () => ({
      add: (node) => setNodes((prev) => (prev.includes(node) ? prev : [...prev, node])),
      remove: (node) => setNodes((prev) => prev.filter((current) => current !== node)),
    }),
    [],
  );
  return { nodes, registry } as const;
}

/**
 * Registers `node` as a branch of the nearest ancestor `FocusScopeBranchProvider`. No-ops when
 * there is no ancestor registry (eg. the layer isn't nested inside a modal layer).
 */
function useFocusScopeBranch(node: HTMLElement | null) {
  const registry = React.useContext(FocusScopeBranchContext);
  React.useEffect(() => {
    if (!node || !registry) return;
    registry.add(node);
    return () => registry.remove(node);
  }, [node, registry]);
}

/* -------------------------------------------------------------------------------------------------
 * Utils
 * -----------------------------------------------------------------------------------------------*/

/**
 * Attempts focusing the first element in a list of candidates.
 * Stops when focus has actually moved.
 */
function focusFirst(candidates: HTMLElement[], { select = false } = {}) {
  const [firstCandidate] = candidates;
  if (!firstCandidate) {
    return;
  }
  const previouslyFocusedElement = getRootActiveElement(firstCandidate);
  for (const candidate of candidates) {
    focus(candidate, { select });
    if (getRootActiveElement(candidate) !== previouslyFocusedElement) {
      return;
    }
  }
}

/**
 * Whether `nextCandidates` are all radios in a native radio group that has more
 * radios elsewhere in `candidates`. Once focus has been in a group, Safari skips
 * its checked radio when tabbing from an unchecked one, and Chromium skips all
 * but the last focused radio when none is checked.
 */
function isRestOfRadioGroup(nextCandidates: HTMLElement[], candidates: HTMLElement[]) {
  const [nextCandidate] = nextCandidates;
  if (!nextCandidate) {
    return false;
  }
  const radioGroup = candidates.filter((candidate) => isInSameRadioGroup(candidate, nextCandidate));
  return (
    radioGroup.length > nextCandidates.length &&
    nextCandidates.every((candidate) => radioGroup.includes(candidate))
  );
}

/**
 * Returns the shadow root the node is rendered in, or its document otherwise.
 */
function getRootNode(node: Node): Document | ShadowRoot {
  const rootNode = node.getRootNode();
  if (rootNode.nodeType === rootNode.DOCUMENT_FRAGMENT_NODE && 'host' in rootNode) {
    return rootNode as ShadowRoot;
  }
  return getOwnerDocument(node);
}

function isSelectableInput(element: HTMLElement): element is HTMLInputElement {
  return element.tagName === 'INPUT' && typeof (element as HTMLInputElement).select === 'function';
}

function focus(element?: HTMLElement | null, { select = false, preventScroll = true } = {}) {
  // only focus if that element is focusable
  if (element && element.focus) {
    const previouslyFocusedElement = getRootActiveElement(element);
    // Avoid scrolling during automatic focus changes, but let Tab reveal its target.
    element.focus({ preventScroll });
    // only select if its not the same element, it supports selection and we need to select
    if (element !== previouslyFocusedElement && isSelectableInput(element) && select)
      element.select();
  }
}

/* -------------------------------------------------------------------------------------------------
 * FocusScope stack
 * -----------------------------------------------------------------------------------------------*/

type FocusScopeAPI = {
  paused: boolean;
  pause(): void;
  resume(): void;
  recoverFocus?: (() => void) | undefined;
};
const focusScopesStack = createFocusScopesStack();

function createFocusScopesStack() {
  /** A stack of focus scopes, with the active one at the top */
  let stack: FocusScopeAPI[] = [];

  return {
    add(focusScope: FocusScopeAPI) {
      // Reconnecting an existing scope must preserve its position below any newer scopes.
      if (stack.includes(focusScope)) {
        return;
      }
      // pause the currently active focus scope (at the top of the stack)
      stack[0]?.pause();
      stack.unshift(focusScope);
      focusScope.resume();
    },

    remove(focusScope: FocusScopeAPI) {
      stack = arrayRemove(stack, focusScope);
      const previousScope = stack[0];
      if (previousScope?.paused) {
        previousScope.resume();
        // Only retry recovery when returning to a previous scope. A scope added
        // during focusout would otherwise interrupt the incoming focus change.
        previousScope.recoverFocus?.();
      }
    },
  };
}

function removeLinks(items: HTMLElement[]) {
  return items.filter((item) => item.tagName !== 'A');
}

export {
  FocusScope,
  FocusScopeBranchProvider,
  useFocusScopeBranchRegistry,
  useFocusScopeBranch,
  useFocusScopeTabBoundary,
  //
  FocusScope as Root,
};
export type { FocusScopeProps, FocusScopeBranchProviderProps, FocusScopeBranchRegistry };
