/*
 * Copyright 2022 Adobe. All rights reserved.
 * This file is licensed to you under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License. You may obtain a copy
 * of the License at http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software distributed under
 * the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
 * OF ANY KIND, either express or implied. See the License for the specific language
 * governing permissions and limitations under the License.
 */

// Adapted from React Aria's `isVirtualPointerEvent`. The Android check reads
// the user agent from the event's own window.
// https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/utils/isVirtualEvent.ts

/**
 * Whether a pointer event was sent by a screen reader instead of a real
 * pointer. These events can have the wrong coordinates and target, so the
 * `click` that follows is the one to act on.
 */
export function isVirtualPointerEvent(event: PointerEvent): boolean {
  const userAgent = event.view?.navigator.userAgent ?? '';
  if (/Android/i.test(userAgent)) {
    // TalkBack double tap reports a 1x1 mouse pointer with no pressure.
    return (
      event.width === 1 &&
      event.height === 1 &&
      event.pressure === 0 &&
      event.detail === 0 &&
      event.pointerType === 'mouse'
    );
  }
  // Pressure can't be used on its own because Safari always reports zero.
  // https://bugs.webkit.org/show_bug.cgi?id=206216
  return event.width === 0 && event.height === 0;
}
