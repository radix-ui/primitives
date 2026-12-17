import * as React from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as Portal from './portal';

describe('Portal.Root', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Portal.Root
        ref={ref}
        data-testid="portal"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        Portalled
      </Portal.Root>,
    );

    const portal = screen.getByTestId('portal');
    expect(portal.tagName).toBe('DIV');
    expect(portal.parentElement).toBe(document.body);
    expect(portal).toHaveClass('custom-class');
    expect(portal.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(portal);

    fireEvent.click(portal);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <Portal.Root
        asChild
        ref={ref}
        data-testid="portal"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <article>Portalled</article>
      </Portal.Root>,
    );

    const portal = screen.getByTestId('portal');
    expect(portal.tagName).toBe('ARTICLE');
    expect(portal.parentElement).toBe(document.body);
    expect(portal).toHaveClass('custom-class');
    expect(portal.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(portal);

    fireEvent.click(portal);
    expect(onClick).toHaveBeenCalled();
  });

  it('spreads them onto the element it renders inside a given `container`', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();
    const container = document.createElement('section');
    document.body.append(container);

    render(
      <Portal.Root
        container={container}
        ref={ref}
        data-testid="portal"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        Portalled
      </Portal.Root>,
    );

    const portal = screen.getByTestId('portal');
    expect(portal.parentElement).toBe(container);
    expect(portal).toHaveClass('custom-class');
    expect(portal.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(portal);

    fireEvent.click(portal);
    expect(onClick).toHaveBeenCalled();

    container.remove();
  });

  it('hydrates without errors when the `container` exists before hydration', async () => {
    const portalContainer = document.createElement('section');
    const root = document.createElement('div');
    document.body.append(portalContainer, root);

    function App({ container }: { container: Element | null }) {
      return (
        <main>
          <Portal.Root container={container} data-testid="portal">
            Portalled
          </Portal.Root>
          <p>Main content</p>
        </main>
      );
    }

    root.innerHTML = renderToString(<App container={null} />);

    const errors: unknown[] = [];
    const consoleError = vi.spyOn(console, 'error').mockImplementation((...args) => {
      errors.push(args);
    });
    let hydratedRoot: ReturnType<typeof hydrateRoot> | undefined;
    try {
      await act(async () => {
        hydratedRoot = hydrateRoot(root, <App container={portalContainer} />, {
          onRecoverableError(error) {
            errors.push(error);
          },
        });
      });

      expect(errors).toEqual([]);
      expect(screen.getByTestId('portal').parentElement).toBe(portalContainer);
    } finally {
      consoleError.mockRestore();
      act(() => hydratedRoot?.unmount());
      portalContainer.remove();
      root.remove();
    }
  });
});

describe('Portal.Provider', () => {
  afterEach(cleanup);

  it('renders portals into the provided `container`', () => {
    const container = document.createElement('section');
    document.body.append(container);

    render(
      <Portal.Provider container={container}>
        <Portal.Root data-testid="portal">Portalled</Portal.Root>
      </Portal.Provider>,
    );

    expect(screen.getByTestId('portal').parentElement).toBe(container);

    container.remove();
  });

  it('prefers the `container` prop of a portal over the provided `container`', () => {
    const providerContainer = document.createElement('section');
    const portalContainer = document.createElement('section');
    document.body.append(providerContainer, portalContainer);

    render(
      <Portal.Provider container={providerContainer}>
        <Portal.Root container={portalContainer} data-testid="portal">
          Portalled
        </Portal.Root>
      </Portal.Provider>,
    );

    expect(screen.getByTestId('portal').parentElement).toBe(portalContainer);

    providerContainer.remove();
    portalContainer.remove();
  });

  it('uses the `container` of the nearest provider', () => {
    const outerContainer = document.createElement('section');
    const innerContainer = document.createElement('section');
    document.body.append(outerContainer, innerContainer);

    render(
      <Portal.Provider container={outerContainer}>
        <Portal.Root data-testid="outer-portal">Outer</Portal.Root>
        <Portal.Provider container={innerContainer}>
          <Portal.Root data-testid="inner-portal">Inner</Portal.Root>
        </Portal.Provider>
      </Portal.Provider>,
    );

    expect(screen.getByTestId('outer-portal').parentElement).toBe(outerContainer);
    expect(screen.getByTestId('inner-portal').parentElement).toBe(innerContainer);

    outerContainer.remove();
    innerContainer.remove();
  });

  it('falls back to `document.body` when a nested provider has a `null` container', () => {
    const container = document.createElement('section');
    document.body.append(container);

    render(
      <Portal.Provider container={container}>
        <Portal.Provider container={null}>
          <Portal.Root data-testid="portal">Portalled</Portal.Root>
        </Portal.Provider>
      </Portal.Provider>,
    );

    expect(screen.getByTestId('portal').parentElement).toBe(document.body);

    container.remove();
  });

  it('renders portals into a `container` set from a ref', () => {
    function App() {
      const [container, setContainer] = React.useState<HTMLElement | null>(null);
      return (
        <Portal.Provider container={container}>
          <section ref={setContainer} data-testid="container" />
          <Portal.Root data-testid="portal">Portalled</Portal.Root>
        </Portal.Provider>
      );
    }

    render(<App />);

    expect(screen.getByTestId('portal').parentElement).toBe(screen.getByTestId('container'));
  });

  it('hydrates without errors when the provided `container` exists before hydration', async () => {
    const portalContainer = document.createElement('section');
    const root = document.createElement('div');
    document.body.append(portalContainer, root);

    function App({ container }: { container: Element | null }) {
      return (
        <Portal.Provider container={container}>
          <main>
            <Portal.Root data-testid="portal">Portalled</Portal.Root>
            <p>Main content</p>
          </main>
        </Portal.Provider>
      );
    }

    root.innerHTML = renderToString(<App container={null} />);

    const errors: unknown[] = [];
    const consoleError = vi.spyOn(console, 'error').mockImplementation((...args) => {
      errors.push(args);
    });
    let hydratedRoot: ReturnType<typeof hydrateRoot> | undefined;
    try {
      await act(async () => {
        hydratedRoot = hydrateRoot(root, <App container={portalContainer} />, {
          onRecoverableError(error) {
            errors.push(error);
          },
        });
      });

      expect(errors).toEqual([]);
      expect(screen.getByTestId('portal').parentElement).toBe(portalContainer);
    } finally {
      consoleError.mockRestore();
      act(() => hydratedRoot?.unmount());
      portalContainer.remove();
      root.remove();
    }
  });
});
