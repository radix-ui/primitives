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

describe('usePortalRegistry', () => {
  afterEach(cleanup);

  it('makes nested portals available in effects of the same commit', () => {
    let elementsInEffect: Element[] = [];

    function Layer({ children }: { children: React.ReactNode }) {
      const registry = Portal.usePortalRegistry();
      React.useEffect(() => {
        elementsInEffect = [...registry.elements];
      }, [registry]);
      return (
        <Portal.PortalRegistryProvider registry={registry}>
          {children}
        </Portal.PortalRegistryProvider>
      );
    }

    render(
      <Layer>
        <Portal.Root data-testid="nested-portal" />
      </Layer>,
    );

    expect(elementsInEffect).toEqual([screen.getByTestId('nested-portal')]);
  });

  it('does not register portals outside of the provider', () => {
    let registry: Portal.PortalRegistry | undefined;

    function Layer({ children }: { children: React.ReactNode }) {
      registry = Portal.usePortalRegistry();
      return (
        <Portal.PortalRegistryProvider registry={registry}>
          {children}
        </Portal.PortalRegistryProvider>
      );
    }

    render(
      <>
        <Portal.Root data-testid="outside-portal" />
        <Layer>
          <Portal.Root data-testid="nested-portal" />
        </Layer>
      </>,
    );

    expect([...registry!.elements]).toEqual([screen.getByTestId('nested-portal')]);
  });

  it('registers portals with every ancestor registry', () => {
    const registries: Record<string, Portal.PortalRegistry> = {};

    function Layer({ name, children }: { name: string; children?: React.ReactNode }) {
      const registry = Portal.usePortalRegistry();
      registries[name] = registry;
      return (
        <Portal.PortalRegistryProvider registry={registry}>
          {children}
        </Portal.PortalRegistryProvider>
      );
    }

    render(
      <Layer name="outer">
        <Portal.Root data-testid="outer-portal">
          <Layer name="inner">
            <Portal.Root data-testid="inner-portal" />
          </Layer>
        </Portal.Root>
      </Layer>,
    );

    const outerPortal = screen.getByTestId('outer-portal');
    const innerPortal = screen.getByTestId('inner-portal');
    expect(registries.outer!.elements).toEqual(new Set([outerPortal, innerPortal]));
    expect(registries.inner!.elements).toEqual(new Set([innerPortal]));
  });

  it('removes portals from every ancestor registry when they unmount', () => {
    const registries: Record<string, Portal.PortalRegistry> = {};

    function Layer({ name, children }: { name: string; children?: React.ReactNode }) {
      const registry = Portal.usePortalRegistry();
      registries[name] = registry;
      return (
        <Portal.PortalRegistryProvider registry={registry}>
          {children}
        </Portal.PortalRegistryProvider>
      );
    }

    function App({ showInnerPortal }: { showInnerPortal: boolean }) {
      return (
        <Layer name="outer">
          <Layer name="inner">{showInnerPortal ? <Portal.Root /> : null}</Layer>
        </Layer>
      );
    }

    const { rerender } = render(<App showInnerPortal />);
    expect(registries.outer!.elements.size).toBe(1);
    expect(registries.inner!.elements.size).toBe(1);

    rerender(<App showInnerPortal={false} />);
    expect(registries.outer!.elements.size).toBe(0);
    expect(registries.inner!.elements.size).toBe(0);
  });

  it('registers the child element when `asChild` is set', () => {
    let registry: Portal.PortalRegistry | undefined;

    function Layer({ children }: { children: React.ReactNode }) {
      registry = Portal.usePortalRegistry();
      return (
        <Portal.PortalRegistryProvider registry={registry}>
          {children}
        </Portal.PortalRegistryProvider>
      );
    }

    render(
      <Layer>
        <Portal.Root asChild>
          <section data-testid="child" />
        </Portal.Root>
      </Layer>,
    );

    expect([...registry!.elements]).toEqual([screen.getByTestId('child')]);
  });

  it('notifies subscribers of registered elements and of those that register later', () => {
    let registry: Portal.PortalRegistry | undefined;

    function Layer({ children }: { children: React.ReactNode }) {
      registry = Portal.usePortalRegistry();
      return (
        <Portal.PortalRegistryProvider registry={registry}>
          {children}
        </Portal.PortalRegistryProvider>
      );
    }

    function App({ showLaterPortal }: { showLaterPortal: boolean }) {
      return (
        <Layer>
          <Portal.Root data-testid="first-portal" />
          {showLaterPortal ? <Portal.Root data-testid="later-portal" /> : null}
        </Layer>
      );
    }

    const { rerender } = render(<App showLaterPortal={false} />);
    const listener = vi.fn();
    registry!.subscribe(listener);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenLastCalledWith(screen.getByTestId('first-portal'));

    rerender(<App showLaterPortal />);

    expect(listener).toHaveBeenCalledTimes(2);
    expect(listener).toHaveBeenLastCalledWith(screen.getByTestId('later-portal'));
  });

  it('calls the cleanup of a subscriber while the element is still connected', () => {
    let registry: Portal.PortalRegistry | undefined;

    function Layer({ children }: { children: React.ReactNode }) {
      registry = Portal.usePortalRegistry();
      return (
        <Portal.PortalRegistryProvider registry={registry}>
          {children}
        </Portal.PortalRegistryProvider>
      );
    }

    function App({ showPortal }: { showPortal: boolean }) {
      return <Layer>{showPortal ? <Portal.Root /> : null}</Layer>;
    }

    const { rerender } = render(<App showPortal />);
    const isConnectedOnCleanup: boolean[] = [];
    registry!.subscribe((element) => () => isConnectedOnCleanup.push(element.isConnected));

    rerender(<App showPortal={false} />);

    expect(isConnectedOnCleanup).toEqual([true]);
  });

  it('stops notifying a subscriber once it unsubscribes', () => {
    let registry: Portal.PortalRegistry | undefined;

    function Layer({ children }: { children: React.ReactNode }) {
      registry = Portal.usePortalRegistry();
      return (
        <Portal.PortalRegistryProvider registry={registry}>
          {children}
        </Portal.PortalRegistryProvider>
      );
    }

    function App({ showPortal }: { showPortal: boolean }) {
      return <Layer>{showPortal ? <Portal.Root /> : null}</Layer>;
    }

    const { rerender } = render(<App showPortal />);
    const cleanup = vi.fn();
    const listener = vi.fn(() => cleanup);
    const unsubscribe = registry!.subscribe(listener);
    unsubscribe();

    rerender(<App showPortal={false} />);
    rerender(<App showPortal />);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(cleanup).not.toHaveBeenCalled();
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
