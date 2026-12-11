import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { Primitive } from '@radix-ui/react-primitive';
import { useLayoutEffect } from '@radix-ui/react-use-layout-effect';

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
    const isHydrated = useIsHydrated();
    if (!isHydrated) {
      return null;
    }

    const container = containerProp || contextContainer || globalThis?.document?.body || null;
    return container
      ? ReactDOM.createPortal(<Primitive.div {...portalProps} ref={forwardedRef} />, container)
      : null;
  },
);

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
  //
  Portal as Root,
  PortalProvider as Provider,
};
export type { PortalProps, PortalProviderProps };
