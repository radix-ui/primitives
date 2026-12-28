import * as React from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useLabelId } from './use-label-id';

const LabelContext = React.createContext<{
  labelId: string | undefined;
  setLabelId: React.Dispatch<React.SetStateAction<string | undefined>>;
}>({ labelId: undefined, setLabelId: () => {} });

function Group({ children }: { children?: React.ReactNode }) {
  const [labelId, setLabelId] = React.useState<string | undefined>(undefined);
  const context = React.useMemo(() => ({ labelId, setLabelId }), [labelId]);
  return (
    <LabelContext.Provider value={context}>
      <div role="group" aria-labelledby={labelId}>
        {children}
      </div>
    </LabelContext.Provider>
  );
}

function Label({
  id: idProp,
  generatedId = 'generated',
  asChild,
  children,
}: {
  id?: string;
  generatedId?: string;
  asChild?: boolean;
  children?: React.ReactNode;
}) {
  const { labelId, setLabelId } = React.useContext(LabelContext);
  const id = useLabelId({ id: idProp, generatedId, asChild, children, labelId, setLabelId });
  return asChild ? children : <span id={id}>{children}</span>;
}

describe('useLabelId', () => {
  afterEach(cleanup);

  it('uses the generated id when there is no id', () => {
    render(
      <Group>
        <Label>Label</Label>
      </Group>,
    );
    expect(screen.getByText('Label')).toHaveAttribute('id', 'generated');
    expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', 'generated');
  });

  it('uses the generated id when the id is empty', () => {
    render(
      <Group>
        <Label id="">Label</Label>
      </Group>,
    );
    expect(screen.getByText('Label')).toHaveAttribute('id', 'generated');
    expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', 'generated');
  });

  // React < 18 only has a generated id after mounting
  it('does not reference the label until it has an id', () => {
    const { rerender } = render(
      <Group>
        <Label generatedId="">Label</Label>
      </Group>,
    );
    expect(screen.getByText('Label')).not.toHaveAttribute('id');
    expect(screen.getByRole('group')).not.toHaveAttribute('aria-labelledby');

    rerender(
      <Group>
        <Label generatedId="generated">Label</Label>
      </Group>,
    );
    expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', 'generated');
  });

  it('follows the id as it changes', () => {
    const { rerender } = render(
      <Group>
        <Label id="first">Label</Label>
      </Group>,
    );
    expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', 'first');

    rerender(
      <Group>
        <Label id="second">Label</Label>
      </Group>,
    );
    expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', 'second');

    rerender(<Group />);
    expect(screen.getByRole('group')).not.toHaveAttribute('aria-labelledby');
  });

  it('prefers the id of the child when `asChild` is set', () => {
    render(
      <Group>
        <Label asChild id="label">
          <h2 id="child">Label</h2>
        </Label>
      </Group>,
    );
    expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', 'child');
  });

  it('does not reference a child that removes its id', () => {
    render(
      <Group>
        <Label asChild id="label">
          <h2 id={undefined}>Label</h2>
        </Label>
      </Group>,
    );
    expect(screen.getByRole('group')).not.toHaveAttribute('aria-labelledby');
  });

  it('ignores the id of the child when `asChild` is not set', () => {
    render(
      <Group>
        <Label id="label">
          <b id="child">Label</b>
        </Label>
      </Group>,
    );
    expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', 'label');
  });

  // Elements passed from a server component can be lazy references
  it.runIf('use' in React)('reads the id of a lazy child', async () => {
    const lazyChild = {
      $$typeof: Symbol.for('react.lazy'),
      _payload: Promise.resolve(<h2 id="child">Label</h2>),
      _init: () => <h2 id="child">Label</h2>,
    } as unknown as React.ReactElement;

    await act(async () => {
      render(
        <React.Suspense fallback={null}>
          <Group>
            <Label asChild>{lazyChild}</Label>
          </Group>
        </React.Suspense>,
      );
    });
    expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', 'child');
  });

  it('references the remaining label when the older of two unmounts', () => {
    const { rerender } = render(
      <Group>
        <Label key="a" id="a" />
      </Group>,
    );
    rerender(
      <Group>
        <Label key="a" id="a" />
        <Label key="b" id="b" />
      </Group>,
    );
    expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', 'b');

    rerender(
      <Group>
        <Label key="b" id="b" />
      </Group>,
    );
    expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', 'b');
  });

  it('references the remaining label when the newer of two unmounts', () => {
    const { rerender } = render(
      <Group>
        <Label key="a" id="a" />
        <Label key="b" id="b" />
      </Group>,
    );
    expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', 'b');

    rerender(
      <Group>
        <Label key="a" id="a" />
      </Group>,
    );
    expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', 'a');
  });

  it('keeps the reference in strict mode', () => {
    render(
      <React.StrictMode>
        <Group>
          <Label id="label">Label</Label>
        </Group>
      </React.StrictMode>,
    );
    expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', 'label');
  });
});
