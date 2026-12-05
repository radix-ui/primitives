import * as React from 'react';
import userEvent from '@testing-library/user-event';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as FocusScope from '@radix-ui/react-focus-scope';
import * as RovingFocusGroup from './roving-focus-group';

describe('RovingFocusGroup', () => {
  afterEach(cleanup);

  // Regression test for https://github.com/radix-ui/primitives/issues/4313
  describe('given a RovingFocusGroup as the first tabbable inside a looping, trapped FocusScope', () => {
    let first: HTMLElement;
    let second: HTMLElement;
    let last: HTMLElement;

    beforeEach(() => {
      const rendered = render(
        <div>
          <button>outside before</button>
          <FocusScope.Root asChild loop trapped>
            <div>
              <RovingFocusGroup.Root aria-label="options" orientation="vertical">
                <RovingFocusGroup.Item asChild>
                  <button>one</button>
                </RovingFocusGroup.Item>
                <RovingFocusGroup.Item asChild>
                  <button>two</button>
                </RovingFocusGroup.Item>
                <RovingFocusGroup.Item asChild>
                  <button>three</button>
                </RovingFocusGroup.Item>
              </RovingFocusGroup.Root>
              <textarea aria-label="note" />
              <button>submit</button>
            </div>
          </FocusScope.Root>
          <button>outside after</button>
        </div>,
      );
      first = rendered.getByText('one');
      second = rendered.getByText('two');
      last = rendered.getByText('submit');
    });

    it('should wrap to the last element on a plain shift+tab keydown from the first item', () => {
      first.focus();
      const notCancelled = fireEvent.keyDown(first, { key: 'Tab', shiftKey: true, keyCode: 9 });
      expect(notCancelled).toBe(false);
      expect(last).toHaveFocus();
    });

    it('should wrap to the last element on shift+tab from the first item', async () => {
      first.focus();
      await userEvent.tab({ shift: true });
      await waitFor(() => expect(last).toHaveFocus());
    });

    it('should wrap to the last element on shift+tab after moving with the arrow keys', async () => {
      first.focus();
      await userEvent.keyboard('{ArrowDown}');
      await waitFor(() => expect(second).toHaveFocus());
      await userEvent.tab({ shift: true });
      await waitFor(() => expect(last).toHaveFocus());
    });

    it('should return to the group on tab from the last element', async () => {
      last.focus();
      await userEvent.tab();
      await waitFor(() => expect(first).toHaveFocus());
    });
  });

  describe('given a RovingFocusGroup outside any FocusScope', () => {
    it('should leave the group on shift+tab from the first item', async () => {
      const rendered = render(
        <div>
          <button>before</button>
          <RovingFocusGroup.Root aria-label="options">
            <RovingFocusGroup.Item asChild>
              <button>one</button>
            </RovingFocusGroup.Item>
            <RovingFocusGroup.Item asChild>
              <button>two</button>
            </RovingFocusGroup.Item>
          </RovingFocusGroup.Root>
        </div>,
      );
      rendered.getByText('one').focus();
      await userEvent.tab({ shift: true });
      await waitFor(() => expect(rendered.getByText('before')).toHaveFocus());
    });
  });
});
