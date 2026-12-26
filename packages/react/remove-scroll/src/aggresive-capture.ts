// Fork of https://github.com/theKashey/react-remove-scroll
// MIT License, Copyright (c) Anton Korzunov
import { canUseDOM } from '@radix-ui/utils/can-use-dom';
import { getOwnerWindow } from '@radix-ui/utils/dom';

let passiveSupported = false;

if (canUseDOM) {
  const ownerWindow = getOwnerWindow(null);
  try {
    const options = Object.defineProperty({}, 'passive', {
      get() {
        passiveSupported = true;
        return true;
      },
    });

    // @ts-expect-error
    ownerWindow.addEventListener('test', options, options);
    // @ts-expect-error
    ownerWindow.removeEventListener('test', options, options);
  } catch {
    passiveSupported = false;
  }
}

export const nonPassive = passiveSupported ? { passive: false } : false;
