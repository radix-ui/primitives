import * as React from 'react';
import { observeElementRect, type Measurable } from '@radix-ui/rect';

/**
 * Use this custom hook to get access to an element's rect
 * (getBoundingClientRect) and observe it along time.
 * @deprecated
 */
export function useRect(measurable: Measurable | null) {
  const [rect, setRect] = React.useState<DOMRect>();
  React.useEffect(() => {
    if (measurable) {
      const unobserve = observeElementRect(measurable, setRect);
      return () => {
        setRect(undefined);
        unobserve();
      };
    }
    return;
  }, [measurable]);
  return rect;
}
