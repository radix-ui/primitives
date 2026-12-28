import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { useComposedRefs } from '@radix-ui/react-compose-refs';
import { canUseDOM } from '@radix-ui/utils/can-use-dom';
import { getOwnerDocument } from '@radix-ui/utils/dom';
import { Primitive } from '@radix-ui/react-primitive';
import { useLayoutEffect } from '@radix-ui/utils/react/use-layout-effect';

/* -------------------------------------------------------------------------------------------------
 * PortalProvider
 * -----------------------------------------------------------------------------------------------*/

const PortalContext = React.createContext<Element | DocumentFragment | null>(null);

interface PortalProviderProps {
  children?: React.ReactNode | undefined;
  /**
   * The default container for portaled content that doesn't specify its own
   * `container`. Falls back to `document.body` when `null` or `undefined`.
   */
  container: Element | DocumentFragment | null | undefined;
}

const PortalProvider: React.FC<PortalProviderProps> = ({ container, children }) => {
  return <PortalContext.Provider value={container || null}>{children}</PortalContext.Provider>;
};

/* -------------------------------------------------------------------------------------------------
 * Portal
 * -----------------------------------------------------------------------------------------------*/

type PortalElement = React.ComponentRef<typeof Primitive.div>;
type PrimitiveDivProps = React.ComponentPropsWithoutRef<typeof Primitive.div>;
interface PortalProps extends PrimitiveDivProps {
  /**
   * An optional container where the portaled content should be appended.
   */
  container?: Element | DocumentFragment | null | undefined;
}

const Portal = /* @__PURE__ */ React.forwardRef<PortalElement, PortalProps>(
  function Portal(props, forwardedRef) {
    const { container: containerProp, ...portalProps } = props;
    const contextContainer = React.useContext(PortalContext);
    const registry = React.useContext(PortalRegistryContext);
    const unregisterRef = React.useRef<(() => void) | null>(null);
    // Registering from the ref callback rather than an effect makes the element
    // available to ancestors' effects in the same commit it mounts in
    const registerElement = React.useCallback(
      (element: PortalElement | null) => {
        unregisterRef.current?.();
        unregisterRef.current = element && registry ? registry.register(element) : null;
      },
      [registry],
    );
    const composedRefs = useComposedRefs(forwardedRef, registerElement);
    const isHydrated = useIsHydrated();
    if (!isHydrated) {
      return null;
    }

    const container =
      containerProp || contextContainer || (canUseDOM ? getOwnerDocument(null).body : null);
    return container
      ? ReactDOM.createPortal(<Primitive.div {...portalProps} ref={composedRefs} />, container)
      : null;
  },
);

/* -------------------------------------------------------------------------------------------------
 * PortalRegistry
 * -----------------------------------------------------------------------------------------------*/

/**
 * Collects the elements rendered by `Portal`s nested in a layer's React tree,
 * including those nested in other registries. They belong to the layer even
 * though they render outside of its DOM subtree, so a modal layer (eg.
 * `Dialog`) keeps them exposed when hiding everything else from assistive
 * technology.
 *
 * Elements are registered while their commit is applied, so those mounting in
 * the same commit as the layer are available in its effects.
 *
 * See: https://github.com/radix-ui/primitives/issues/4380
 */
interface PortalRegistry {
  /**
   * Elements rendered by currently mounted nested `Portal`s.
   */
  readonly elements: ReadonlySet<Element>;
  /**
   * Adds `element` to this registry and its ancestors. Returns a function that
   * removes it again.
   *
   * @returns A function that removes the element from the registry.
   */
  register: (element: Element) => () => void;
  /**
   * Calls `listener` with each registered element, now and as they register,
   * and the function it returns once that element unregisters.
   *
   * @returns A function that stops calling the listener.
   */
  subscribe: (listener: PortalRegistryListener) => () => void;
}

type PortalRegistryListener = (element: Element) => (() => void) | void;

interface PortalRegistrySubscription {
  listener: PortalRegistryListener;
  cleanups: Map<Element, () => void>;
}

const PortalRegistryContext = React.createContext<PortalRegistry | null>(null);

interface PortalRegistryProviderProps {
  registry: PortalRegistry;
  children?: React.ReactNode | undefined;
}

function PortalRegistryProvider({ registry, children }: PortalRegistryProviderProps) {
  return (
    <PortalRegistryContext.Provider value={registry}>{children}</PortalRegistryContext.Provider>
  );
}

function usePortalRegistry(): PortalRegistry {
  const parentRegistry = React.useContext(PortalRegistryContext);
  const [registry] = React.useState<PortalRegistry>(() => {
    const elements = new Set<Element>();
    const subscriptions = new Set<PortalRegistrySubscription>();
    return {
      elements,
      register(element) {
        elements.add(element);
        for (const subscription of subscriptions) {
          notifySubscription(subscription, element);
        }
        const unregisterFromParent = parentRegistry?.register(element);
        return () => {
          elements.delete(element);
          for (const { cleanups } of subscriptions) {
            cleanups.get(element)?.();
            cleanups.delete(element);
          }
          unregisterFromParent?.();
        };
      },
      subscribe(listener) {
        const subscription: PortalRegistrySubscription = { listener, cleanups: new Map() };
        subscriptions.add(subscription);
        for (const element of elements) {
          notifySubscription(subscription, element);
        }
        return () => {
          subscriptions.delete(subscription);
        };
      },
    };
  });
  return registry;
}

function notifySubscription(subscription: PortalRegistrySubscription, element: Element) {
  const cleanup = subscription.listener(element);
  if (cleanup) {
    subscription.cleanups.set(element, cleanup);
  }
}

/* -----------------------------------------------------------------------------------------------*/

// This implementation of useIsHydrated varies slightly from the one in
// use-is-hydrated. It uses `useLayoutEffect` instead of `useEffect` for the
// legacy path. We want to render portal content immediately during hydration to
// avoid flashing.

const useSyncExternalStore: typeof React.useSyncExternalStore | undefined = (React as any)[
  ' useSyncExternalStore '.trim().toString()
];

function subscribe() {
  return () => {};
}

/**
 * Determines whether or not the component tree has been hydrated.
 */
function useIsHydratedModern() {
  return useSyncExternalStore!(
    subscribe,
    () => true,
    () => false,
  );
}

function useIsHydratedLegacy() {
  const [isHydrated, setIsHydrated] = React.useState(false);
  useLayoutEffect(() => setIsHydrated(true), []);
  return isHydrated;
}

const useIsHydrated =
  typeof useSyncExternalStore === 'function' ? useIsHydratedModern : useIsHydratedLegacy;

export {
  Portal,
  PortalProvider,
  PortalRegistryProvider,
  usePortalRegistry,
  //
  Portal as Root,
  PortalProvider as Provider,
};
export type { PortalProps, PortalProviderProps, PortalRegistry, PortalRegistryProviderProps };
