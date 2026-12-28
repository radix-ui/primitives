import * as React from 'react';
import { useLayoutEffect } from '@radix-ui/utils/react/use-layout-effect';
import { getOwnerWindow } from '@radix-ui/utils/dom';
import { useStateMachine } from './use-state-machine.js';

interface PresenceProps {
  children: React.ReactElement | ((props: { present: boolean }) => React.ReactElement);
  present: boolean;
}

const Presence: React.FC<PresenceProps> = (props) => {
  const { present, children } = props;
  const presence = usePresence(present);

  const child = (
    typeof children === 'function'
      ? children({ present: presence.isPresent })
      : React.Children.only(children)
  ) as React.ReactElement<{ ref?: React.Ref<HTMLElement> | undefined }>;

  const ref = useStableComposedRefs(presence.ref, getElementRef(child));
  const forceMount = typeof children === 'function';
  return forceMount || presence.isPresent ? React.cloneElement(child, { ref }) : null;
};

/* -------------------------------------------------------------------------------------------------
 * usePresence
 * -----------------------------------------------------------------------------------------------*/

const PRESENCE_MACHINE = {
  mounted: {
    UNMOUNT: 'unmounted',
    ANIMATION_OUT: 'unmountSuspended',
  },
  unmountSuspended: {
    MOUNT: 'mounted',
    ANIMATION_END: 'unmounted',
  },
  unmounted: {
    MOUNT: 'mounted',
  },
} as const;

function usePresence(present: boolean) {
  const mountedRef = React.useRef(false);
  const animationCleanupRef = React.useRef<(() => void) | undefined>(undefined);
  const stylesRef = React.useRef<CSSStyleDeclaration | null>(null);
  const prevPresentRef = React.useRef(present);
  const prevAnimationNameRef = React.useRef<string>('none');
  const mountAnimationNameRef = React.useRef<string | undefined>(undefined);
  const initialState = present ? 'mounted' : 'unmounted';
  const [state, send] = useStateMachine(initialState, PRESENCE_MACHINE);

  useLayoutEffect(() => {
    mountedRef.current = true;
    if (!animationCleanupRef.current) {
      send('ANIMATION_END');
    }
    return () => {
      mountedRef.current = false;
    };
  }, [send]);

  React.useEffect(() => {
    if (state === 'mounted') {
      // Use the animation name captured during the layout phase (or the ref
      // callback on first mount). By the time this passive effect runs,
      // sibling effects like react-remove-scroll and DismissableLayer may have
      // dirtied body styles, so re-reading from the live CSSStyleDeclaration
      // here would force an expensive synchronous style recalculation.
      // See: https://github.com/radix-ui/primitives/issues/1634
      prevAnimationNameRef.current =
        mountAnimationNameRef.current ?? getAnimationName(stylesRef.current);
      mountAnimationNameRef.current = undefined;
    } else {
      prevAnimationNameRef.current = 'none';
    }
  }, [state]);

  useLayoutEffect(() => {
    const styles = stylesRef.current;
    const wasPresent = prevPresentRef.current;
    const hasPresentChanged = wasPresent !== present;

    if (hasPresentChanged) {
      const prevAnimationName = prevAnimationNameRef.current;
      const currentAnimationName = getAnimationName(styles);

      if (present) {
        // Capture the animation name now, while styles are still "clean"
        // (before sibling passive effects dirty the body). The later passive
        // effect will read from this ref instead of the live
        // CSSStyleDeclaration, avoiding a forced style recalculation.
        mountAnimationNameRef.current = currentAnimationName;
        send('MOUNT');
      } else if (currentAnimationName === 'none' || styles?.display === 'none') {
        // If there is no exit animation or the element is hidden, animations won't run
        // so we unmount instantly
        send('UNMOUNT');
      } else {
        /**
         * When `present` changes to `false`, we check changes to animation-name to
         * determine whether an animation has started. We chose this approach (reading
         * computed styles) because there is no `animationrun` event and `animationstart`
         * fires after `animation-delay` has expired which would be too late.
         */
        const isAnimating = prevAnimationName !== currentAnimationName;

        if (wasPresent && isAnimating) {
          send('ANIMATION_OUT');
        } else {
          send('UNMOUNT');
        }
      }

      prevPresentRef.current = present;
    }
  }, [present, send]);

  const subscribeToAnimation = React.useCallback(
    (node: HTMLElement) => {
      let timeoutId: number;
      let restoreFillMode: (() => void) | undefined;
      const ownerWindow = getOwnerWindow(node);
      /**
       * Triggering an ANIMATION_OUT during an ANIMATION_IN will fire an `animationcancel`
       * event for ANIMATION_IN after we have entered `unmountSuspended` state. So, we
       * make sure we only trigger ANIMATION_END for the currently active animation.
       */
      const handleAnimationEnd = (event: AnimationEvent) => {
        const currentAnimationName = getAnimationName(stylesRef.current);
        // The event.animationName is unescaped for CSS syntax,
        // so we need to escape it to compare with the animationName computed from the style.
        const isCurrentAnimation = currentAnimationName.includes(CSS.escape(event.animationName));
        if (event.target === node && isCurrentAnimation) {
          // With React 18 concurrency this update is applied a frame after the
          // animation ends, creating a flash of visible content. By setting the
          // animation fill mode to "forwards", we force the node to keep the
          // styles of the last keyframe, removing the flash.
          //
          // Previously we flushed the update via ReactDom.flushSync, but with
          // exit animations this resulted in the node being removed from the
          // DOM before the synthetic animationEnd event was dispatched, meaning
          // user-provided event handlers would not be called.
          // https://github.com/radix-ui/primitives/pull/1849
          send('ANIMATION_END');
          if (!prevPresentRef.current) {
            if (!restoreFillMode) {
              const originalFillMode = node.style.animationFillMode;
              restoreFillMode = () => {
                if (node.style.animationFillMode === 'forwards') {
                  node.style.animationFillMode = originalFillMode;
                }
              };
            }
            node.style.animationFillMode = 'forwards';
            // Reset the style after the node had time to unmount (for cases
            // where the component chooses not to unmount). Doing this any
            // sooner than `setTimeout` (e.g. with `requestAnimationFrame`)
            // still causes a flash.
            ownerWindow.clearTimeout(timeoutId);
            timeoutId = ownerWindow.setTimeout(() => {
              restoreFillMode?.();
              restoreFillMode = undefined;
            });
          }
        }
      };
      const handleAnimationStart = (event: AnimationEvent) => {
        if (event.target === node) {
          // if animation occurred, store its name as the previous animation.
          prevAnimationNameRef.current = getAnimationName(stylesRef.current);
        }
      };
      node.addEventListener('animationstart', handleAnimationStart);
      node.addEventListener('animationcancel', handleAnimationEnd);
      node.addEventListener('animationend', handleAnimationEnd);
      return () => {
        ownerWindow.clearTimeout(timeoutId);
        restoreFillMode?.();
        node.removeEventListener('animationstart', handleAnimationStart);
        node.removeEventListener('animationcancel', handleAnimationEnd);
        node.removeEventListener('animationend', handleAnimationEnd);
      };
    },
    [send],
  );

  return {
    isPresent: ['mounted', 'unmountSuspended'].includes(state),
    ref: React.useCallback(
      (node: HTMLElement | null) => {
        animationCleanupRef.current?.();
        animationCleanupRef.current = undefined;
        if (node) {
          const styles = getOwnerWindow(node).getComputedStyle(node);
          stylesRef.current = styles;
          // Eagerly read the animation name while styles are clean. Ref
          // callbacks fire during the commit phase, before any passive effects
          // can dirty body styles. This cached value is consumed by the passive
          // effect that records prevAnimationNameRef, letting it skip a
          // redundant (and expensive) live-style read.
          mountAnimationNameRef.current = getAnimationName(styles);
          animationCleanupRef.current = subscribeToAnimation(node);
        } else {
          stylesRef.current = null;
          // A replacement may attach in the same commit.
          queueMicrotask(() => {
            if (mountedRef.current && !animationCleanupRef.current) {
              send('ANIMATION_END');
            }
          });
        }
      },
      [send, subscribeToAnimation],
    ),
  };
}

/* -----------------------------------------------------------------------------------------------*/

type PossibleRef<T> = React.Ref<T> | undefined;

function setRef<T>(ref: PossibleRef<T>, value: T | null) {
  if (typeof ref === 'function') {
    return ref(value);
  } else if (ref !== null && ref !== undefined) {
    ref.current = value;
  }
}

/**
 * A stable callback avoids detaching and reattaching animation listeners
 * when a consumer supplies a new ref on each render. It also avoids repeatedly
 * calling consumer refs that schedule a state update on attach.
 *
 * The latest refs are read when the node attaches, so the most recent consumer
 * ref receives it. The node is detached from the refs that received it, since
 * by then the child may have been replaced by one without them (eg. a closed
 * `SelectContent`).
 *
 * @see https://github.com/radix-ui/primitives/issues/3664
 */
function useStableComposedRefs<T>(...refs: PossibleRef<T>[]): React.RefCallback<T> {
  // Keep the latest refs without changing the callback identity. Assigning during render is
  // safe here because we only ever read `.current` later (at commit time, in the ref callback).
  const refsRef = React.useRef(refs);
  refsRef.current = refs;
  const attachedRefsRef = React.useRef<PossibleRef<T>[]>([]);

  return React.useCallback((node: T | null) => {
    if (node === null) {
      const attachedRefs = attachedRefsRef.current;
      attachedRefsRef.current = [];
      for (const ref of attachedRefs) {
        setRef(ref, null);
      }
      return;
    }

    const currentRefs = refsRef.current;
    attachedRefsRef.current = currentRefs;
    let hasCleanup = false;
    const cleanups = currentRefs.map((ref) => {
      const cleanup = setRef(ref, node);
      if (!hasCleanup && typeof cleanup === 'function') {
        hasCleanup = true;
      }
      return cleanup;
    });

    if (hasCleanup) {
      return () => {
        attachedRefsRef.current = [];
        for (let i = 0; i < cleanups.length; i++) {
          const cleanup = cleanups[i];
          if (typeof cleanup === 'function') {
            cleanup();
          } else {
            setRef(currentRefs[i], null);
          }
        }
      };
    }
  }, []);
}

function getAnimationName(styles: CSSStyleDeclaration | null) {
  return styles?.animationName || 'none';
}

// Before React 19 accessing `element.props.ref` will throw a warning and suggest using `element.ref`
// After React 19 accessing `element.ref` does the opposite.
// https://github.com/facebook/react/pull/28348
//
// Access the ref using the method that doesn't yield a warning.
function getElementRef(element: React.ReactElement<{ ref?: React.Ref<unknown> | undefined }>) {
  // React <=18 in DEV
  let getter = Object.getOwnPropertyDescriptor(element.props, 'ref')?.get;
  let mayWarn = getter && 'isReactWarning' in getter && getter.isReactWarning;
  if (mayWarn) {
    return (element as any).ref;
  }

  // React 19 in DEV
  getter = Object.getOwnPropertyDescriptor(element, 'ref')?.get;
  mayWarn = getter && 'isReactWarning' in getter && getter.isReactWarning;
  if (mayWarn) {
    return element.props.ref;
  }

  // Not DEV
  return element.props.ref || (element as any).ref;
}

export {
  Presence,
  //
  Presence as Root,
};
export type { PresenceProps };
