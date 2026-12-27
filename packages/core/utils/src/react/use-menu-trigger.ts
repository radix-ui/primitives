import * as React from 'react';
import { getOwnerDocument, getOwnerWindow } from '../dom.js';
import { isVirtualPointerEvent } from '../is-virtual-pointer-event.js';

type MenuTriggerPointerType = 'mouse' | 'touch' | 'pen' | 'virtual';

interface MenuTriggerActivationDetails {
  /**
   * `virtual` is a click that no pointer press on the trigger led to: a screen
   * reader, `element.click()`, or a click on the trigger's label.
   */
  pointerType: MenuTriggerPointerType;
}

interface UseMenuTriggerOptions {
  disabled?: boolean | undefined;
  /**
   * Called with the native event that counts as activating the trigger: the
   * `pointerdown` of a mouse, or the `click` of anything else.
   */
  onActivate(
    event: React.PointerEvent<HTMLElement> | React.MouseEvent<HTMLElement>,
    details: MenuTriggerActivationDetails,
  ): void;
}

interface MenuTriggerHandlers {
  onPointerDown: React.PointerEventHandler<HTMLElement>;
  onClick: React.MouseEventHandler<HTMLElement>;
}

/**
 * Decides which native event activates a trigger that opens a menu-like popup,
 * so every such trigger agrees on what a "click" is:
 *
 * - A mouse activates on `pointerdown`, so the user can press, drag to an item
 *   and release to select it.
 * - Touch and pen activate on `click`, so a press that turns into a scroll or
 *   ends away from the trigger does nothing.
 * - A click with no pointer press on the trigger activates on `click`.
 *
 * The rules follow React Aria's `usePress` and `useMenuTrigger`, without their
 * press events.
 * https://react-aria.adobe.com/blog/building-a-button-part-1
 */
export function useMenuTrigger(options: UseMenuTriggerOptions): MenuTriggerHandlers {
  const { disabled = false, onActivate } = options;
  // The press that the next `click` on the trigger completes. `ignored` is a
  // press that must not activate on either event.
  const pressRef = React.useRef<MenuTriggerPointerType | 'ignored' | null>(null);
  const removePressEndListenersRef = React.useRef<(() => void) | null>(null);

  React.useEffect(() => {
    return () => {
      removePressEndListenersRef.current?.();
    };
  }, []);

  const onPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    // React bubbles events through portals, so ignore presses in portaled content.
    if (disabled || !event.currentTarget.contains(event.target as Node)) {
      return;
    }

    removePressEndListenersRef.current?.();
    pressRef.current = null;

    // Only the left button (pointerdown fires for all mouse buttons).
    if (event.button !== 0) {
      return;
    }

    if (isVirtualPointerEvent(event.nativeEvent)) {
      pressRef.current = 'virtual';
      return;
    }

    const trigger = event.currentTarget;
    const pointerId = event.pointerId;
    const ownerDocument = getOwnerDocument(trigger);
    const handlePointerUp = (pointerUpEvent: PointerEvent) => {
      if (pointerUpEvent.pointerId !== pointerId) {
        return;
      }
      removePressEndListeners();
      // A press released away from the trigger is not followed by a click on it.
      // The path is used because `target` is the host for a trigger in a shadow root.
      if (!pointerUpEvent.composedPath().includes(trigger)) {
        pressRef.current = null;
        return;
      }
      // The click follows the release in the same task. If none came, such as
      // when the press opened a context menu, forget the press so that it
      // doesn't decide what a later click does.
      const ownerWindow = getOwnerWindow(trigger);
      const timeout = ownerWindow.setTimeout(() => {
        pressRef.current = null;
        removePressEndListenersRef.current = null;
      }, 0);
      removePressEndListenersRef.current = () => {
        ownerWindow.clearTimeout(timeout);
        removePressEndListenersRef.current = null;
      };
    };
    const handlePointerCancel = (pointerCancelEvent: PointerEvent) => {
      if (pointerCancelEvent.pointerId !== pointerId) {
        return;
      }
      removePressEndListeners();
      pressRef.current = null;
    };
    const removePressEndListeners = () => {
      ownerDocument.removeEventListener('pointerup', handlePointerUp, true);
      ownerDocument.removeEventListener('pointercancel', handlePointerCancel, true);
      removePressEndListenersRef.current = null;
    };
    ownerDocument.addEventListener('pointerup', handlePointerUp, true);
    ownerDocument.addEventListener('pointercancel', handlePointerCancel, true);
    removePressEndListenersRef.current = removePressEndListeners;

    // A consumer that prevents the default of the press opts out of activation.
    if (event.defaultPrevented) {
      pressRef.current = 'ignored';
      return;
    }

    // Release implicit pointer capture so the press can move to other elements.
    // https://www.w3.org/TR/pointerevents3/#implicit-pointer-capture
    const target = event.target as HTMLElement;
    if (target.hasPointerCapture(pointerId)) {
      target.releasePointerCapture(pointerId);
    }

    // Pen is grouped with touch because a pen press can also become a scroll.
    if (event.pointerType === 'touch' || event.pointerType === 'pen') {
      pressRef.current = event.pointerType;
      return;
    }

    // Any other pointer type waits for the click.
    if (event.pointerType !== 'mouse') {
      pressRef.current = 'virtual';
      return;
    }

    // The control key makes a left click a right click on macOS.
    if (event.ctrlKey) {
      pressRef.current = 'ignored';
      return;
    }

    pressRef.current = 'mouse';
    onActivate(event, { pointerType: 'mouse' });
  };

  const onClick = (event: React.MouseEvent<HTMLElement>) => {
    if (disabled || !event.currentTarget.contains(event.target as Node)) {
      return;
    }

    const press = pressRef.current;
    pressRef.current = null;
    removePressEndListenersRef.current?.();

    switch (press) {
      case 'mouse':
      case 'ignored': {
        // A mouse press was already handled on `pointerdown`.
        return;
      }
      case 'touch':
      case 'pen': {
        onActivate(event, { pointerType: press });
        return;
      }
      case 'virtual':
      case null: {
        onActivate(event, { pointerType: 'virtual' });
        return;
      }
      default: {
        press satisfies never;
      }
    }
  };

  return { onPointerDown, onClick };
}
