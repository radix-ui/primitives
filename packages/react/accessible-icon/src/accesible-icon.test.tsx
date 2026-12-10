import * as React from 'react';
import { axe } from 'vitest-axe';
import type { RenderResult } from '@testing-library/react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { AccessibleIcon } from './accessible-icon';
import { afterEach, describe, it, beforeEach, vi, expect } from 'vitest';

const LABEL_TEXT = 'Close';

const AccessibleIconTest = (props: Omit<React.ComponentProps<typeof AccessibleIcon>, 'label'>) => (
  <AccessibleIcon {...props} label={LABEL_TEXT} />
);

describe('given a default AccessibleIcon', () => {
  let rendered: RenderResult;
  let label: HTMLElement;

  afterEach(cleanup);

  beforeEach(() => {
    rendered = render(
      <AccessibleIconTest>
        <svg
          viewBox="0 0 32 32"
          width={24}
          height={24}
          fill="none"
          stroke="currentColor"
          data-testid="icon"
        >
          <path d="M2 30 L30 2 M30 30 L2 2" />
        </svg>
      </AccessibleIconTest>,
    );

    label = rendered.getByText(LABEL_TEXT);
  });

  it('should have no accessibility violations', async () => {
    expect(await axe(rendered.container)).toHaveNoViolations();
  });

  it('should have a label', () => {
    expect(label).toBeInTheDocument();
  });

  it('should add an aria-hidden attribute to the child', () => {
    const svg = rendered.getByTestId('icon');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
  });

  it('should set focusable attribute on the child to false', () => {
    const svg = rendered.getByTestId('icon');
    expect(svg.getAttribute('focusable')).toBe('false');
  });
});

describe('given an AccessibleIcon without children', () => {
  it('should error', () => {
    // Even though the error is caught, it still gets printed to the console
    // so we mock that out to avoid the wall of red text.
    const spy = vi.spyOn(console, 'error');
    spy.mockImplementation(() => {});

    expect(() => render(<AccessibleIconTest />)).toThrowError();

    spy.mockRestore();
  });
});

describe('given an AccessibleIcon with React Flight lazy references', () => {
  afterEach(cleanup);

  const REACT_LAZY_TYPE = Symbol.for('react.lazy');
  function createFlightLazy<T>(resolve: () => Promise<T> | T) {
    let state: 'pending' | 'fulfilled' | 'rejected' = 'pending';
    let value: T;
    let reason: unknown;
    const promise = Promise.resolve()
      .then(resolve)
      .then(
        (v) => {
          state = 'fulfilled';
          value = v;
        },
        (e) => {
          state = 'rejected';
          reason = e;
        },
      );
    const chunk = {
      get status() {
        return state;
      },
      get value() {
        return value;
      },
      get reason() {
        return reason;
      },
      then: promise.then.bind(promise),
      catch: promise.catch.bind(promise),
      finally: promise.finally.bind(promise),
    };
    return {
      $$typeof: REACT_LAZY_TYPE,
      _payload: chunk,
      _init: (c: typeof chunk) => {
        if (c.status === 'fulfilled') {
          return c.value;
        }
        if (c.status === 'rejected') {
          throw c.reason;
        }
        throw c;
      },
    } as unknown as React.ReactNode;
  }

  it('should unwrap a lazy reference that resolves to an element', async () => {
    const lazyIcon = createFlightLazy(() => (
      <svg viewBox="0 0 32 32" data-testid="icon">
        <path d="M2 30 L30 2 M30 30 L2 2" />
      </svg>
    ));

    await act(async () => {
      render(
        <React.Suspense fallback={<div>loading</div>}>
          <AccessibleIconTest>{lazyIcon}</AccessibleIconTest>
        </React.Suspense>,
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const svg = screen.getByTestId('icon');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('focusable')).toBe('false');
    expect(screen.getByText(LABEL_TEXT)).toBeInTheDocument();
  });

  it('should unwrap a lazy reference that resolves to another lazy reference', async () => {
    const innerLazy = createFlightLazy(() => (
      <svg viewBox="0 0 32 32" data-testid="icon">
        <path d="M2 30 L30 2 M30 30 L2 2" />
      </svg>
    ));
    const outerLazy = createFlightLazy(() => Promise.resolve(innerLazy));

    await act(async () => {
      render(
        <React.Suspense fallback={<div>loading</div>}>
          <AccessibleIconTest>{outerLazy}</AccessibleIconTest>
        </React.Suspense>,
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const svg = screen.getByTestId('icon');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('focusable')).toBe('false');
  });
});
