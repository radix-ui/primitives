import * as React from 'react';
import { describe, expect, it } from 'vitest';
import { createSlot, createSlottable } from './create-slot';
import * as Slot from './index';
import { unstable_mergeProps } from './merge-props';
import { useSlotContext } from './slot-context';

/**
 * Regression tests for https://github.com/radix-ui/primitives/issues/4072
 *
 * Runs under React's `react-server` build. `createSlot` should be called at
 * module scope by every primitive-based component, so it and everything it imports
 * must evaluate on the server without touching context. Only the `"use client"`
 * modules behind `Slot` / `Slot.Provider` may use context.
 */

const ServerSlot = createSlot('Server');
const ServerSlottable = createSlottable('Server');

/** Runs `Slot` the way a Server Component would, returning what it renders. */
function renderServerSlot(props: Slot.SlotProps): React.ReactElement<Slot.SlotProps> {
  const { render } = Slot.Slot as unknown as {
    render: (props: Slot.SlotProps, ref: null) => React.ReactElement<Slot.SlotProps>;
  };
  return render(props, null);
}

describe('Slot in React Server Components', () => {
  it('runs under the `react-server` condition', () => {
    // If this fails, the rest of this suite would pass for the wrong reasons.
    expect(React.createContext).toBeUndefined();
  });

  it.each([
    ['@radix-ui/react-slot', () => import('./index')],
    ['@radix-ui/react-slot/create-slot', () => import('./create-slot')],
    ['@radix-ui/react-slot/merge-props', () => import('./merge-props')],
    ['radix-ui/slot', () => import('../../radix-ui/src/slot')],
    ['radix-ui/slot/create-slot', () => import('../../radix-ui/src/slot/create-slot')],
    ['radix-ui/slot/merge-props', () => import('../../radix-ui/src/slot/merge-props')],
  ])('imports `%s` without throwing', async (_entrypoint, importEntrypoint) => {
    await expect(importEntrypoint()).resolves.toBeDefined();
  });

  it('creates slots at module scope', () => {
    expect(ServerSlot.displayName).toBe('Server.Slot');
    expect(ServerSlottable.displayName).toBe('Server.Slottable');
  });

  it('keeps `Slot.Provider` behind a client boundary', () => {
    for (const clientComponent of [Slot.Provider, Slot.SlotProvider]) {
      expect(() => (clientComponent as () => unknown)()).toThrow(/is on the client/);
    }
  });

  it('leaves merging props to a client component so that `Slot.Provider` is honored', () => {
    const child = <a href="/">link</a>;
    const element = renderServerSlot({ className: 'slot', children: child });
    expect(() => (element.type as () => unknown)()).toThrow(/is on the client/);
    expect(element.props).toMatchObject({ className: 'slot', children: child });
  });

  it('resolves a `Slottable` and its siblings before crossing the client boundary', () => {
    const element = renderServerSlot({
      children: [
        <span key="icon">icon</span>,
        <Slot.Slottable key="slottable">
          <a href="/">link</a>
        </Slot.Slottable>,
      ],
    });
    const slotted = element.props.children as React.ReactElement<React.ComponentProps<'a'>>;
    expect(slotted.type).toBe('a');
    expect(slotted.props.href).toBe('/');
    expect(slotted.props.children).toEqual([expect.objectContaining({ type: 'span' }), 'link']);
  });

  it('calls a `Slottable` render function before crossing the client boundary', () => {
    const element = renderServerSlot({
      children: (
        <Slot.Slottable child={<a href="/">link</a>}>
          {(slottable) => <b>bold {slottable}</b>}
        </Slot.Slottable>
      ),
    });
    const slotted = element.props.children as React.ReactElement<React.ComponentProps<'a'>>;
    expect(slotted.type).toBe('a');
    expect(slotted.props.href).toBe('/');
    expect(slotted.props.children).toMatchObject([
      { type: 'b', props: { children: ['bold ', 'link'] } },
    ]);
  });

  it('calls a `Slottable` render function when rendered outside of a `Slot`', () => {
    const Slottable = Slot.Slottable as (props: Slot.SlottableProps) => React.ReactNode;
    expect(Slottable({ child: 'text', children: (slottable) => <b>{slottable}</b> })).toEqual(
      <b>text</b>,
    );
  });

  it('throws a Slottable error when a render-prop `child` is not an element', () => {
    expect(() =>
      renderServerSlot({
        children: <Slot.Slottable child="text">{(slottable) => <b>{slottable}</b>}</Slot.Slottable>,
      }),
    ).toThrow(/Slot failed to slot onto its `Slottable`/);
  });

  it('falls back to the default merge strategy without reading context', () => {
    expect(useSlotContext()).toBe(unstable_mergeProps);
  });
});
