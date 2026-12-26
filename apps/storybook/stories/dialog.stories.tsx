import * as React from 'react';
import { createPortal } from 'react-dom';
import { AlertDialog, Dialog, DropdownMenu, HoverCard, Popover, Select } from 'radix-ui';
import * as DismissableLayer from 'radix-ui/unstable/dismissable-layer';
import Plot from 'react-plotly.js';
import styles from './dialog.stories.module.css';
import { ExternalOverlayTrigger } from './external-overlay';
import popoverStyles from './popover.stories.module.css';

export default { title: 'Components/Dialog' };

export const InIframe = () => (
  <div style={{ display: 'flex', gap: 20 }}>
    <iframe
      title="Dialog pane"
      width={600}
      height={400}
      src="/iframe.html?id=components-dialog--with-popover-closing-on-window-blur&viewMode=story"
    />
    <iframe title="Other pane" srcDoc={'<input aria-label="Other input" />'} />
  </div>
);

// Embed this story in an iframe to check that closing the popover on window blur
// does not move focus back from another pane when its exit animation finishes.
export const WithPopoverClosingOnWindowBlur = () => {
  const [dialogContent, setDialogContent] = React.useState<HTMLDivElement | null>(null);
  const [popoverOpen, setPopoverOpen] = React.useState(false);

  React.useEffect(() => {
    const handleBlur = () => setPopoverOpen(false);
    window.addEventListener('blur', handleBlur);
    return () => window.removeEventListener('blur', handleBlur);
  }, []);

  return (
    <Dialog.Root defaultOpen>
      <Dialog.Portal>
        <Dialog.Content ref={setDialogContent} style={{ padding: 20, border: '1px solid' }}>
          <Dialog.Title>Dialog pane</Dialog.Title>
          <Dialog.Description>The popover closes when this pane loses focus.</Dialog.Description>
          <Popover.Root open={popoverOpen} onOpenChange={setPopoverOpen}>
            <Popover.Trigger>Open popover</Popover.Trigger>
            <Popover.Portal container={dialogContent}>
              <Popover.Content
                className={popoverStyles.animatedContent}
                onCloseAutoFocus={(event) => event.preventDefault()}
              >
                <input aria-label="Popover input" />
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <input aria-label="Dialog input" />
          <Dialog.Close>Close dialog</Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export const Styled = () => (
  <Dialog.Root>
    <Dialog.Trigger className={styles.trigger}>open</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className={styles.overlay} />
      <Dialog.Content className={styles.contentDefault}>
        <Dialog.Title>Booking info</Dialog.Title>
        <Dialog.Description>Please enter the info for your booking below.</Dialog.Description>
        <Dialog.Close className={styles.close}>close</Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
);

export const NonModal = () => (
  <>
    <Dialog.Root modal={false}>
      <Dialog.Trigger className={styles.trigger}>open (non-modal)</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content
          className={[styles.contentDefault, styles.contentSheet].join(' ')}
          onInteractOutside={(event) => event.preventDefault()}
        >
          <Dialog.Title>Booking info</Dialog.Title>
          <Dialog.Description>Description</Dialog.Description>
          <Dialog.Close className={styles.close}>close</Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>

    {Array.from({ length: 5 }, (_, i) => (
      <div key={i} style={{ marginTop: 20 }}>
        <textarea
          style={{ width: 800, height: 400 }}
          defaultValue="Lorem ipsum dolor sit amet consectetur adipisicing elit. Quaerat nobis at ipsa, nihil tempora debitis maxime dignissimos non amet, minima expedita alias et fugit voluptate laborum placeat odio dolore ab!"
        />
      </div>
    ))}
  </>
);

export const Controlled = () => {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger>{open ? 'close' : 'open'}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.contentDefault}>
          <Dialog.Title>Title</Dialog.Title>
          <Dialog.Description>Description</Dialog.Description>
          <Dialog.Close>close</Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export const FocusTrap = () => (
  <>
    <Dialog.Root>
      <Dialog.Trigger>open</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.contentDefault}>
          <Dialog.Close>close</Dialog.Close>
          <Dialog.Title>Title</Dialog.Title>
          <Dialog.Description>Description</Dialog.Description>
          <div>
            <label htmlFor="firstName">First Name</label>
            <input type="text" id="firstName" placeholder="John" />

            <label htmlFor="lastName">Last Name</label>
            <input type="text" id="lastName" placeholder="Doe" />

            <button type="submit">Send</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>

    <p>These elements can't be focused when the dialog is opened.</p>
    <button type="button">A button</button>
    <input type="text" placeholder="Another focusable element" />
  </>
);

export const Suspense = () => {
  const [pending, setPending] = React.useState<{
    promise: Promise<void>;
    resolve: () => void;
  } | null>(null);

  function suspend() {
    let resolvePromise: () => void;
    const promise = new Promise<void>((resolve) => {
      resolvePromise = resolve;
    });
    setPending({
      promise,
      resolve: () => {
        setPending(null);
        resolvePromise();
      },
    });
  }

  return (
    <React.Suspense
      fallback={
        <button type="button" style={{ pointerEvents: 'auto' }} onClick={() => pending?.resolve()}>
          Resume dialogs
        </button>
      }
    >
      <Dialog.Root open>
        <Dialog.Portal>
          <Dialog.Overlay className={styles.overlay} />
          <Dialog.Content className={styles.contentDefault}>
            <Dialog.Title>Edit profile</Dialog.Title>
            <Dialog.Description>Reveal this dialog, then open a confirmation.</Dialog.Description>
            <label>
              Name <input aria-label="Name" />
            </label>
            <button type="button" onClick={suspend}>
              Suspend dialog
            </button>
            <AlertDialog.Root>
              <AlertDialog.Trigger>Open confirmation</AlertDialog.Trigger>
              <AlertDialog.Portal>
                <AlertDialog.Overlay className={styles.overlay} />
                <AlertDialog.Content className={styles.contentDefault}>
                  <AlertDialog.Title>Discard changes?</AlertDialog.Title>
                  <AlertDialog.Description>
                    Focus should stay in this confirmation.
                  </AlertDialog.Description>
                  <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
                  <button type="button" onClick={suspend}>
                    Suspend dialogs
                  </button>
                </AlertDialog.Content>
              </AlertDialog.Portal>
            </AlertDialog.Root>
            {pending && <SuspendDialog promise={pending.promise} />}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </React.Suspense>
  );
};

function SuspendDialog({ promise }: { promise: Promise<void> }): never {
  throw promise;
}

export const CustomFocus = () => {
  const firstNameRef = React.useRef<HTMLInputElement>(null);
  const searchFieldRef = React.useRef<HTMLInputElement>(null);
  return (
    <>
      <Dialog.Root>
        <Dialog.Trigger>open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className={styles.overlay} />
          <Dialog.Content
            className={styles.contentDefault}
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              firstNameRef.current?.focus();
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              searchFieldRef.current?.focus();
            }}
          >
            <Dialog.Close>close</Dialog.Close>

            <div>
              <Dialog.Title>Title</Dialog.Title>
              <Dialog.Description>
                The first name input will receive the focus after opening the dialog.
              </Dialog.Description>
              <label htmlFor="firstName">First Name</label>
              <input type="text" id="firstName" placeholder="John" ref={firstNameRef} />

              <label htmlFor="lastName">Last Name</label>
              <input type="text" id="lastName" placeholder="Doe" />

              <button type="submit">Send</button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <div>
        <p>The search input will receive the focus after closing the dialog.</p>
        <input type="text" placeholder="Search…" ref={searchFieldRef} />
      </div>
    </>
  );
};

export const NoEscapeDismiss = () => (
  <Dialog.Root>
    <Dialog.Trigger>open</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className={styles.overlay} />
      <Dialog.Content
        className={styles.contentDefault}
        onEscapeKeyDown={(event) => event.preventDefault()}
      >
        <Dialog.Title>Title</Dialog.Title>
        <Dialog.Description>
          The first name input will receive the focus after opening the dialog.
        </Dialog.Description>
        <Dialog.Close>close</Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
);

export const NoPointerDownOutsideDismiss = () => (
  <Dialog.Root>
    <Dialog.Trigger>open</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className={styles.overlay} />
      <Dialog.Content
        className={styles.contentDefault}
        onPointerDownOutside={(event) => event.preventDefault()}
      >
        <Dialog.Title>Title</Dialog.Title>
        <Dialog.Description>Description</Dialog.Description>
        <Dialog.Close>close</Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
);

export const EventPropagation = () => {
  const count = React.useRef(0);
  const [stopPropagation, setStopPropagation] = React.useState(true);
  return (
    <>
      <div
        style={{ padding: '2rem', border: '1px solid black' }}
        onClick={() => {
          count.current++;
          console.log(`clicked the card ${count.current} time${count.current === 1 ? '' : 's'}!`);
        }}
      >
        <Dialog.Root>
          <Dialog.Trigger onClick={(event) => event.stopPropagation()}>open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay
              className={styles.overlay}
              onClick={(event) => {
                if (stopPropagation) {
                  event.stopPropagation();
                }
                console.log('clicked the dialog overlay!');
              }}
            />
            <Dialog.Content
              className={styles.contentDefault}
              onClick={(event) => {
                if (stopPropagation) {
                  event.stopPropagation();
                }
                console.log('clicked the dialog content!');
              }}
            >
              <ExternalOverlayTrigger />
              <Dialog.Close className={styles.close}>close</Dialog.Close>
              <InsideShadowSuggestion />
              <Dialog.Title>Title</Dialog.Title>
              <Dialog.Description>You can close me now!</Dialog.Description>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
      <button type="button" onClick={() => setStopPropagation(!stopPropagation)}>
        Stop propagation: {stopPropagation ? 'on' : 'off'}
      </button>
    </>
  );
};

export const WithPortalContainer = () => {
  const [portalContainer, setPortalContainer] = React.useState<HTMLDivElement | null>(null);
  return (
    <>
      <Dialog.Root>
        <Dialog.Trigger>open</Dialog.Trigger>
        <Dialog.Portal container={portalContainer}>
          <Dialog.Overlay className={styles.overlay} />
          <Dialog.Content className={styles.contentDefault}>
            <Dialog.Title>Title</Dialog.Title>
            <Dialog.Description>Description</Dialog.Description>
            <Dialog.Close>close</Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <div data-portal-container="" ref={setPortalContainer} />
    </>
  );
};

export const Animated = () => (
  <Dialog.Root>
    <Dialog.Trigger>open</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className={[styles.overlay, styles.animatedOverlay].join(' ')} />
      <Dialog.Content className={[styles.contentDefault, styles.animatedContent].join(' ')}>
        <Dialog.Title>Title</Dialog.Title>
        <Dialog.Description>Description</Dialog.Description>
        <Dialog.Close>close</Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
);

export const ForcedMount = () => {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <main>Page content</main>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger>open</Dialog.Trigger>
        <Dialog.Portal forceMount>
          <Dialog.Overlay className={styles.overlay} hidden={!open} />
          <Dialog.Content
            className={styles.contentDefault}
            hidden={!open}
            onInteractOutside={(event) => event.preventDefault()}
          >
            <Dialog.Title>Title</Dialog.Title>
            <Dialog.Description>Description</Dialog.Description>
            <label>
              Name <input />
            </label>
            <Dialog.Close>close</Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
};

export const InnerScrollable = () => (
  <Dialog.Root>
    <Dialog.Trigger className={styles.trigger}>open</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className={styles.overlay} />
      <Dialog.Content className={[styles.contentDefault, styles.contentScrollable].join(' ')}>
        <Dialog.Title>Booking info</Dialog.Title>
        <Dialog.Description>Please enter the info for your booking below.</Dialog.Description>
        <div style={{ backgroundColor: '#eee', height: 500 }} />
        <Dialog.Close className={styles.close}>close</Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
);

export const OuterScrollable = () => (
  <Dialog.Root>
    <Dialog.Trigger className={styles.trigger}>open</Dialog.Trigger>
    <div style={{ backgroundColor: '#eee', width: 300, height: 1000 }} />
    <Dialog.Portal>
      <Dialog.Overlay className={[styles.overlay, styles.scrollableOverlay].join(' ')}>
        <Dialog.Content
          className={[styles.contentDefault, styles.contentInScrollableOverlay].join(' ')}
        >
          <Dialog.Title>Booking info</Dialog.Title>
          <Dialog.Description>Please enter the info for your booking below.</Dialog.Description>
          <div style={{ backgroundColor: '#eee', height: 500 }} />
          <Dialog.Close className={styles.close}>close</Dialog.Close>
        </Dialog.Content>
      </Dialog.Overlay>
    </Dialog.Portal>
  </Dialog.Root>
);

const PLOTLY_DATA = (() => {
  const input =
    '2.50369 91.71 2.51547 91.63 2.527 91.52 2.53878 91.43 2.55057 91.35 2.562 91.26 2.57326 91.17 2.58504 91.08 2.59658 90.92 2.60804 90.6 2.61866 90.08 2.62966 89.23 2.63993 88.1 2.64733 86.95 2.65494 85.21 2.66066 83.2 2.66518 80.99 2.66876 78.7 2.67174 76.39 2.67428 74.04 2.67677 71.69 2.67934 69.34 2.68191 66.99 2.68423 64.63 2.68658 62.29 2.68912 59.97 2.69192 57.64 2.69461 55.29 2.69714 52.94 2.69954 50.58 2.70205 48.23 2.70433 45.86 2.70722 43.53 2.7118 41.37 2.71915 39.91 2.73023 40.8 2.73696 42.76 2.74244 44.9 2.74747 47.07 2.75272 49.23 2.75794 51.39 2.76318 53.53 2.76853 55.67 2.77407 57.75 2.77977 59.86 2.78543 61.97 2.79111 64.07 2.79665 66.2 2.80176 68.3 2.80694 70.44 2.81296 72.48 2.81979 74.43 2.82736 76.27 2.83561 77.88 2.84501 79.15 2.85567 80.13 2.86585 80.72 2.87725 81.06 2.889 81.23 2.90002 81.36 ';
  const values = input.split(' ');
  const x = [];
  const y = [];
  for (let i = 0; i < values.length; i += 2) {
    x.push(Number.parseFloat(values[i] ?? '0'));
    y.push(Number.parseFloat(values[i + 1] ?? '0'));
  }
  return [
    {
      x: x,
      y: y,
      mode: 'lines',
      type: 'scatter',
    },
  ];
})();

export const WithPlotly = () => {
  const layout = {
    xaxis: {
      rangeslider: {},
    },
    yaxis: {
      fixedrange: true,
    },
  };

  return (
    <DismissableLayer.Provider
      // A modal `Dialog` sets `pointer-events: none` on the `body`, which is
      // inherited by the full-viewport "drag cover" Plotly appends to the `body`
      // when a range slider drag starts. That renders the cover inert and breaks
      // the drag. Opt those elements back into pointer interactions via the
      // provider.
      //
      // See: https://github.com/radix-ui/primitives/issues/3222
      onInertElementsAdded={(nodes: Set<Element>) => {
        for (const node of nodes) {
          if (node instanceof HTMLElement && node.classList.contains('dragcover')) {
            node.style.pointerEvents = 'auto';
          }
        }
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
        <Plot
          style={{ width: '100%', maxWidth: 800 }}
          data={PLOTLY_DATA}
          layout={layout}
          debug={true}
          useResizeHandler={true}
        />
        <div>
          <Dialog.Root>
            <Dialog.Trigger className={styles.trigger}>open</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className={styles.overlay} />
              <Dialog.Content className={styles.contentDefault} style={{ width: 800 }}>
                <Dialog.Title className={styles.title}>Plotly in Dialog</Dialog.Title>
                <Plot
                  style={{ width: '100%', height: '100%' }}
                  data={PLOTLY_DATA}
                  layout={layout}
                  debug={true}
                  useResizeHandler={true}
                />
                <Dialog.Close className={styles.close}>close</Dialog.Close>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </div>
    </DismissableLayer.Provider>
  );
};

export const Chromatic = () => (
  <>
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        height: '50vh',
      }}
    >
      <div>
        <h1>Uncontrolled</h1>
        <h2>Closed</h2>
        <Dialog.Root>
          <Dialog.Trigger className={styles.trigger}>open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className={styles.overlay} />
            <Dialog.Content className={[styles.contentDefault, styles.chromaticContent].join(' ')}>
              <Dialog.Title>Title</Dialog.Title>
              <Dialog.Description>Description</Dialog.Description>
              <Dialog.Close className={styles.close}>close</Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>

        <h2>Open</h2>
        <Dialog.Root defaultOpen>
          <Dialog.Trigger className={styles.trigger}>open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay
              className={styles.overlay}
              style={{ left: 0, bottom: '50%', width: '25%' }}
            />
            <Dialog.Content className={styles.chromaticContent} style={{ top: '25%', left: '12%' }}>
              <Dialog.Title>Title</Dialog.Title>
              <Dialog.Description>Description</Dialog.Description>
              <Dialog.Close className={styles.close}>close</Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>

      <div>
        <h1>Uncontrolled with reordered parts</h1>
        <h2>Closed</h2>
        <Dialog.Root>
          <Dialog.Portal>
            <Dialog.Overlay className={styles.overlay} />
            <Dialog.Content className={styles.chromaticContent}>
              <Dialog.Title>Title</Dialog.Title>
              <Dialog.Description>Description</Dialog.Description>
              <Dialog.Close className={styles.close}>close</Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
          <Dialog.Trigger className={styles.trigger}>open</Dialog.Trigger>
        </Dialog.Root>

        <h2>Open</h2>
        <Dialog.Root defaultOpen>
          <Dialog.Portal>
            <Dialog.Overlay
              className={styles.overlay}
              style={{ left: '25%', bottom: '50%', width: '25%' }}
            />
            <Dialog.Content className={styles.chromaticContent} style={{ top: '25%', left: '37%' }}>
              <Dialog.Title>Title</Dialog.Title>
              <Dialog.Description>Description</Dialog.Description>
              <Dialog.Close className={styles.close}>close</Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
          <Dialog.Trigger className={styles.trigger}>open</Dialog.Trigger>
        </Dialog.Root>
      </div>

      <div>
        <h1>Controlled</h1>
        <h2>Closed</h2>
        <Dialog.Root open={false}>
          <Dialog.Trigger className={styles.trigger}>open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className={styles.overlay} />
            <Dialog.Content className={styles.chromaticContent}>
              <Dialog.Title>Title</Dialog.Title>
              <Dialog.Description>Description</Dialog.Description>
              <Dialog.Close className={styles.close}>close</Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>

        <h2>Open</h2>
        <Dialog.Root open>
          <Dialog.Trigger className={styles.trigger}>open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay
              className={styles.overlay}
              style={{ left: '50%', bottom: '50%', width: '25%' }}
            />
            <Dialog.Content className={styles.chromaticContent} style={{ top: '25%', left: '62%' }}>
              <Dialog.Title>Title</Dialog.Title>
              <Dialog.Description>Description</Dialog.Description>
              <Dialog.Close className={styles.close}>close</Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>

      <div>
        <h1>Controlled with reordered parts</h1>
        <h2>Closed</h2>
        <Dialog.Root open={false}>
          <Dialog.Portal>
            <Dialog.Overlay className={styles.overlay} />
            <Dialog.Content className={styles.chromaticContent}>
              <Dialog.Title>Title</Dialog.Title>
              <Dialog.Description>Description</Dialog.Description>
              <Dialog.Close className={styles.close}>close</Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
          <Dialog.Trigger className={styles.trigger}>open</Dialog.Trigger>
        </Dialog.Root>

        <h2>Open</h2>
        <Dialog.Root open>
          <Dialog.Portal>
            <Dialog.Overlay
              className={styles.overlay}
              style={{ left: '75%', bottom: '50%', width: '25%' }}
            />
            <Dialog.Content className={styles.chromaticContent} style={{ top: '25%', left: '88%' }}>
              <Dialog.Title>Title</Dialog.Title>
              <Dialog.Description>Description</Dialog.Description>
              <Dialog.Close className={styles.close}>close</Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
          <Dialog.Trigger className={styles.trigger}>open</Dialog.Trigger>
        </Dialog.Root>
      </div>
    </div>

    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        height: '50vh',
      }}
    >
      <div>
        <h1>Forced mount</h1>
        <Dialog.Root>
          <Dialog.Trigger className={styles.trigger}>open</Dialog.Trigger>
          <Dialog.Portal forceMount>
            <Dialog.Overlay
              className={styles.overlay}
              style={{
                top: '50%',
                backgroundColor: 'rgba(0, 0, 0, 0.3)',
              }}
            />
            <Dialog.Content className={styles.chromaticContent} style={{ left: '25%', top: '75%' }}>
              <Dialog.Title>Title</Dialog.Title>
              <Dialog.Description>Description</Dialog.Description>
              <Dialog.Close className={styles.close}>close</Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>

      <div>
        <h1>State attributes</h1>
        <h2>Closed</h2>
        <Dialog.Root>
          <Dialog.Trigger className={styles.triggerAttr}>open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className={styles.overlayAttr} />
            <Dialog.Content className={[styles.chromaticContent, styles.contentAttr].join(' ')}>
              <Dialog.Title>Title</Dialog.Title>
              <Dialog.Description>Description</Dialog.Description>
              <Dialog.Close className={styles.closeAttr}>close</Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>

        <h2>Open</h2>
        <Dialog.Root defaultOpen>
          <Dialog.Trigger className={styles.triggerAttr}>open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay
              className={[styles.overlay, styles.overlayAttr].join(' ')}
              style={{ left: '50%', top: '50%' }}
            />
            <Dialog.Content
              className={[styles.chromaticContent, styles.contentAttr].join(' ')}
              style={{ left: '75%', top: '75%' }}
            >
              <Dialog.Title>Title</Dialog.Title>
              <Dialog.Description>Description</Dialog.Description>
              <Dialog.Close className={styles.closeAttr}>close</Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </div>
  </>
);
Chromatic.parameters = { chromatic: { disable: false } };

export const Cypress = () => {
  const [modal, setModal] = React.useState(true);
  const [animated, setAnimated] = React.useState(false);
  const [count, setCount] = React.useState(0);
  const [hasDestroyButton, setHasDestroyButton] = React.useState(true);
  const [isHintVisible, setIsHintVisible] = React.useState(false);

  return (
    <>
      <Dialog.Root modal={modal}>
        <Dialog.Trigger className={styles.trigger}>open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Content
            className={[
              styles.contentDefault,
              animated && styles.animatedContent,
              animated && styles.duration50,
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <Dialog.Title>title</Dialog.Title>
            <Dialog.Description>description</Dialog.Description>
            <Dialog.Close className={styles.close}>close</Dialog.Close>
            {hasDestroyButton && (
              <div>
                <button type="button" onClick={() => setHasDestroyButton(false)}>
                  destroy me
                </button>
              </div>
            )}
            <input
              type="text"
              aria-label="field with hint"
              onFocus={() => setIsHintVisible(true)}
              onBlur={() => setIsHintVisible(false)}
            />
            {isHintVisible && <p>hint</p>}
            <input type="text" aria-label="next field" />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <br />
      <br />

      <label>
        <input
          type="checkbox"
          checked={modal}
          onChange={(event) => setModal(Boolean(event.target.checked))}
        />{' '}
        modal
      </label>

      <br />

      <label>
        <input
          type="checkbox"
          checked={animated}
          onChange={(event) => setAnimated(Boolean(event.target.checked))}
        />{' '}
        animated
      </label>

      <br />

      <label>
        count up{' '}
        <button type="button" onClick={() => setCount((count) => count + 1)}>
          {count}
        </button>
      </label>

      <br />

      <label>
        name: <input type="text" placeholder="name" />
      </label>
    </>
  );
};

export const WithExtensionOverlay = () => {
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger className={styles.trigger}>open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className={styles.overlay} />
          <Dialog.Content className={styles.contentDefault}>
            <Dialog.Title>title</Dialog.Title>
            <Dialog.Description>
              Simulates extension UI interacting with a dialog.
            </Dialog.Description>
            <ExternalOverlayTrigger />
            <Dialog.Close className={styles.close}>close</Dialog.Close>
            <InsideShadowSuggestion />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <div data-testid="dialog-state">{open ? 'open' : 'closed'}</div>
    </>
  );
};

function InsideShadowSuggestion() {
  const hostRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const host = hostRef.current;
    if (!host || host.shadowRoot) return;

    const shadowRoot = host.attachShadow({ mode: 'open' });
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'inside shadow suggestion';
    button.style.marginTop = '16px';
    shadowRoot.append(button);
  }, []);

  return <div data-testid="inside-shadow-host" ref={hostRef} />;
}

// Regression test for https://github.com/radix-ui/primitives/issues/4035
export const WithDropdownMenu = () => {
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger className={styles.trigger}>open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className={styles.overlay} data-testid="overlay" />
          <Dialog.Content className={styles.contentDefault}>
            <Dialog.Title>title</Dialog.Title>
            <Dialog.Description>A dialog containing a dropdown menu.</Dialog.Description>
            <DropdownMenu.Root>
              <DropdownMenu.Trigger className={styles.trigger}>open menu</DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  sideOffset={5}
                  style={{ background: 'white', border: '1px solid black', padding: 8 }}
                >
                  <DropdownMenu.Item>menu item</DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
            <Dialog.Close className={styles.close}>close</Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <div data-testid="dialog-state">{open ? 'open' : 'closed'}</div>
    </>
  );
};

/**
 * Verification for https://github.com/radix-ui/primitives/issues/3423
 *
 * A `Popover` (mimicking a cmdk `Command` with an input + scrollable list) nested inside a *modal*
 * `Dialog`. You should be able to type in the input and scroll the list with `Popover modal` either
 * ON or OFF:
 *
 * - OFF (non-modal popover, the shadcn default): the popover registers its content as a branch of
 *   the Dialog, so the Dialog's trapped `FocusScope` no longer reclaims focus and its `RemoveScroll`
 *   treats the popover as a scroll shard.
 * - ON (modal popover): the popover mounts its own `RemoveScroll` + trapped `FocusScope`, which
 *   pauses the Dialog's.
 *
 * Before the fix, the OFF case could neither be typed in nor scrolled.
 */
export const PopoverInModalDialog = () => {
  const [popoverModal, setPopoverModal] = React.useState(false);
  return (
    <Dialog.Root>
      <Dialog.Trigger>open dialog</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.contentDefault}>
          <Dialog.Title>Dialog with a nested Popover</Dialog.Title>
          <Dialog.Description>
            Try to type in the popover's input and scroll its list.
          </Dialog.Description>

          <label style={{ display: 'block', margin: '10px 0' }}>
            <input
              type="checkbox"
              checked={popoverModal}
              onChange={(event) => setPopoverModal(event.target.checked)}
            />{' '}
            Popover <code>modal</code>
          </label>

          <Popover.Root modal={popoverModal}>
            <Popover.Trigger>open popover</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                sideOffset={5}
                style={{
                  background: 'white',
                  border: '1px solid #ccc',
                  borderRadius: 6,
                  boxShadow: '0 2px 10px rgb(0 0 0 / 0.12)',
                  padding: 8,
                  width: 220,
                }}
              >
                <input
                  type="text"
                  placeholder="type to filter…"
                  style={{ width: '100%', boxSizing: 'border-box', marginBottom: 8 }}
                />
                <div style={{ maxHeight: 120, overflow: 'auto' }}>
                  {Array.from({ length: 40 }, (_, i) => (
                    <div key={i} style={{ padding: '4px 8px' }}>
                      Item {i + 1}
                    </div>
                  ))}
                </div>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>

          <br />
          <Dialog.Close>close</Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

/**
 * Verification for https://github.com/radix-ui/primitives/issues/3423 (other primitives)
 *
 * A *non-modal* `DropdownMenu` with a scrollable list and a `HoverCard` with a focusable link,
 * both nested inside a *modal* `Dialog`. Before the fix, the Dialog's trapped `FocusScope` would
 * reclaim focus from these portalled layers (and `RemoveScroll` would block scrolling). They now
 * register their content as branches of the Dialog, so keyboard navigation, focusing the link, and
 * scrolling all work.
 */
export const NestedLayersInModalDialog = () => {
  return (
    <Dialog.Root>
      <Dialog.Trigger>open dialog</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.contentDefault}>
          <Dialog.Title>Dialog with nested menu / hover card</Dialog.Title>
          <Dialog.Description>
            Open the menu and arrow-key through / scroll it, and hover the card to focus its link.
          </Dialog.Description>

          <div style={{ display: 'flex', gap: 12, margin: '10px 0' }}>
            <DropdownMenu.Root modal={false}>
              <DropdownMenu.Trigger>open menu</DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  sideOffset={5}
                  style={{
                    background: 'white',
                    border: '1px solid #ccc',
                    borderRadius: 6,
                    boxShadow: '0 2px 10px rgb(0 0 0 / 0.12)',
                    padding: 4,
                    maxHeight: 160,
                    overflow: 'auto',
                  }}
                >
                  {Array.from({ length: 30 }, (_, i) => (
                    <DropdownMenu.Item key={i} style={{ padding: '4px 8px', outline: 'none' }}>
                      Item {i + 1}
                    </DropdownMenu.Item>
                  ))}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>

            <HoverCard.Root openDelay={0}>
              <HoverCard.Trigger href="#" style={{ alignSelf: 'center' }}>
                hover me
              </HoverCard.Trigger>
              <HoverCard.Portal>
                <HoverCard.Content
                  sideOffset={5}
                  style={{
                    background: 'white',
                    border: '1px solid #ccc',
                    borderRadius: 6,
                    boxShadow: '0 2px 10px rgb(0 0 0 / 0.12)',
                    padding: 12,
                    width: 220,
                  }}
                >
                  This card has a{' '}
                  <a href="https://radix-ui.com" target="_blank" rel="noreferrer">
                    focusable link
                  </a>
                  .
                </HoverCard.Content>
              </HoverCard.Portal>
            </HoverCard.Root>
          </div>

          <Dialog.Close>close</Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

const NESTED_LAYERS = ['popover', 'modal popover', 'dropdown menu', 'select'] as const;
type NestedLayer = (typeof NESTED_LAYERS)[number];

const nestedContentStyle: React.CSSProperties = {
  background: 'white',
  border: '1px solid #ccc',
  borderRadius: 6,
  boxShadow: '0 2px 10px rgb(0 0 0 / 0.12)',
  padding: 8,
};

/**
 * Verification for https://github.com/radix-ui/primitives/issues/4380,
 * https://github.com/radix-ui/primitives/issues/4382 and
 * https://github.com/radix-ui/primitives/issues/4383
 *
 * Opens a modal `Dialog` along with a nested layer, either in the same update or from an effect
 * once the Dialog opens. The nested layer should stay open, receive focus and pointer input, and be
 * exposed to assistive technology.
 */
export const NestedLayerOpeningWithDialog = () => {
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [nestedLayer, setNestedLayer] = React.useState<NestedLayer>('popover');
  const [nestedOpen, setNestedOpen] = React.useState(false);
  const [openNestedFromEffect, setOpenNestedFromEffect] = React.useState(false);

  React.useEffect(() => {
    if (dialogOpen && openNestedFromEffect) {
      setNestedOpen(true);
    }
  }, [dialogOpen, openNestedFromEffect]);

  function openWith(layer: NestedLayer, fromEffect: boolean) {
    setNestedLayer(layer);
    setOpenNestedFromEffect(fromEffect);
    setDialogOpen(true);
    if (!fromEffect) {
      setNestedOpen(true);
    }
  }

  return (
    <>
      {NESTED_LAYERS.map((layer) => (
        <div key={layer} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
          <button type="button" onClick={() => openWith(layer, false)}>
            open dialog with {layer}
          </button>
          <button type="button" onClick={() => openWith(layer, true)}>
            open dialog with {layer} from effect
          </button>
        </div>
      ))}

      <Dialog.Root
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) {
            setNestedOpen(false);
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className={styles.overlay} />
          <Dialog.Content className={styles.contentDefault} data-testid="dialog-content">
            <Dialog.Title>Settings</Dialog.Title>
            <Dialog.Description>A dialog containing a {nestedLayer}.</Dialog.Description>
            <Dialog.Close>close</Dialog.Close>

            {nestedLayer === 'popover' || nestedLayer === 'modal popover' ? (
              <Popover.Root
                open={nestedOpen}
                onOpenChange={setNestedOpen}
                modal={nestedLayer === 'modal popover'}
              >
                <Popover.Trigger>more</Popover.Trigger>
                <Popover.Portal>
                  <Popover.Content
                    data-testid="nested-content"
                    sideOffset={5}
                    style={nestedContentStyle}
                  >
                    <button type="button">first action</button>
                    <button type="button">last action</button>
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>
            ) : null}

            {nestedLayer === 'dropdown menu' ? (
              <DropdownMenu.Root open={nestedOpen} onOpenChange={setNestedOpen}>
                <DropdownMenu.Trigger>more</DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    data-testid="nested-content"
                    sideOffset={5}
                    style={nestedContentStyle}
                  >
                    <DropdownMenu.Item>first item</DropdownMenu.Item>
                    <DropdownMenu.Item>last item</DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            ) : null}

            {nestedLayer === 'select' ? (
              <Select.Root open={nestedOpen} onOpenChange={setNestedOpen} defaultValue="first">
                <Select.Trigger aria-label="choose an option">
                  <Select.Value />
                </Select.Trigger>
                <Select.Portal>
                  <Select.Content data-testid="nested-content" style={nestedContentStyle}>
                    <Select.Viewport>
                      <Select.Item value="first">
                        <Select.ItemText>first option</Select.ItemText>
                      </Select.Item>
                      <Select.Item value="last">
                        <Select.ItemText>last option</Select.ItemText>
                      </Select.Item>
                    </Select.Viewport>
                  </Select.Content>
                </Select.Portal>
              </Select.Root>
            ) : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
};

// Verification for https://github.com/radix-ui/primitives/issues/4384
export const NestedLayersInExternalContainer = () => {
  const [portalHost, setPortalHost] = React.useState<HTMLElement | null>(null);

  return (
    <>
      <Dialog.Root>
        <Dialog.Trigger>open dialog</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className={styles.overlay} />
          <Dialog.Content className={styles.contentDefault} data-testid="dialog-content">
            <Dialog.Title>Settings</Dialog.Title>
            <Dialog.Description>A dialog containing a popover and a select.</Dialog.Description>
            <Dialog.Close>close dialog</Dialog.Close>
            <Popover.Root>
              <Popover.Trigger>open popover</Popover.Trigger>
              <Popover.Portal container={portalHost}>
                <Popover.Content
                  data-testid="popover-content"
                  sideOffset={5}
                  style={nestedContentStyle}
                >
                  More settings
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
            <Select.Root defaultValue="first">
              <Select.Trigger aria-label="choose an option">
                <Select.Value />
              </Select.Trigger>
              <Select.Portal container={portalHost}>
                <Select.Content
                  data-testid="select-content"
                  position="popper"
                  style={nestedContentStyle}
                >
                  <Select.Viewport>
                    <Select.Item value="first">
                      <Select.ItemText>first option</Select.ItemText>
                    </Select.Item>
                    <Select.Item value="last">
                      <Select.ItemText>last option</Select.ItemText>
                    </Select.Item>
                  </Select.Viewport>
                </Select.Content>
              </Select.Portal>
            </Select.Root>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <div
        ref={setPortalHost}
        data-testid="portal-host"
        style={{ position: 'relative', zIndex: 1 }}
      >
        <p data-testid="portal-host-content">other content in the portal host</p>
      </div>
    </>
  );
};

// Verification for https://github.com/radix-ui/primitives/issues/4390
export const NestedLayerInShadowRootContainer = () => {
  const [portalHost, setPortalHost] = React.useState<HTMLElement | null>(null);
  const [selectPortalHost, setSelectPortalHost] = React.useState<HTMLElement | null>(null);

  const attachShadowRoot = React.useCallback((shadowHost: HTMLDivElement | null) => {
    if (!shadowHost) {
      return;
    }
    if (!shadowHost.shadowRoot) {
      shadowHost.attachShadow({ mode: 'open' }).innerHTML = `
        <p data-testid="shadow-content">Content inside the shadow root</p>
        <div aria-live="polite" data-testid="shadow-live-region"></div>
        <div data-testid="shadow-portal-host"></div>
        <div data-testid="shadow-select-portal-host"></div>
      `;
    }
    const shadowRoot = shadowHost.shadowRoot!;
    setPortalHost(shadowRoot.querySelector<HTMLElement>('[data-testid="shadow-portal-host"]'));
    setSelectPortalHost(
      shadowRoot.querySelector<HTMLElement>('[data-testid="shadow-select-portal-host"]'),
    );
  }, []);

  return (
    <>
      <Dialog.Root>
        <Dialog.Trigger>open dialog</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className={styles.overlay} />
          <Dialog.Content className={styles.contentDefault} data-testid="dialog-content">
            <Dialog.Title>Settings</Dialog.Title>
            <Dialog.Description>A dialog containing a popover.</Dialog.Description>
            <Dialog.Close>close dialog</Dialog.Close>
            <Popover.Root>
              <Popover.Trigger>open popover</Popover.Trigger>
              <Popover.Portal container={portalHost}>
                <Popover.Content
                  data-testid="popover-content"
                  sideOffset={5}
                  style={nestedContentStyle}
                >
                  More settings
                  <Select.Root defaultValue="first">
                    <Select.Trigger aria-label="choose an option">
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Portal container={selectPortalHost}>
                      <Select.Content
                        data-testid="select-content"
                        position="popper"
                        style={nestedContentStyle}
                      >
                        <Select.Viewport>
                          <Select.Item value="first">
                            <Select.ItemText>first option</Select.ItemText>
                          </Select.Item>
                          <Select.Item value="last">
                            <Select.ItemText>last option</Select.ItemText>
                          </Select.Item>
                        </Select.Viewport>
                      </Select.Content>
                    </Select.Portal>
                  </Select.Root>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <div
        ref={attachShadowRoot}
        data-testid="shadow-host"
        style={{ position: 'relative', zIndex: 1 }}
      />
    </>
  );
};

// Verification for https://github.com/radix-ui/primitives/issues/4385
// Verification for https://github.com/radix-ui/primitives/issues/3353
export const InShadowRoot = () => {
  const [shadowContainer, setShadowContainer] = React.useState<HTMLElement | null>(null);

  const attachShadowRoot = React.useCallback((shadowHost: HTMLDivElement | null) => {
    if (!shadowHost) {
      return;
    }
    if (!shadowHost.shadowRoot) {
      shadowHost.attachShadow({ mode: 'open' }).innerHTML =
        '<div data-testid="shadow-container"></div>';
    }
    setShadowContainer(
      shadowHost.shadowRoot!.querySelector<HTMLElement>('[data-testid="shadow-container"]'),
    );
  }, []);

  return (
    <div ref={attachShadowRoot} data-testid="shadow-host">
      {shadowContainer
        ? createPortal(
            <Dialog.Root>
              <Dialog.Trigger>open dialog</Dialog.Trigger>
              <Dialog.Portal container={shadowContainer}>
                <Dialog.Content data-testid="dialog-content" style={nestedContentStyle}>
                  <Dialog.Title>Booking info</Dialog.Title>
                  <Dialog.Description>A dialog rendered inside a shadow root.</Dialog.Description>
                  <label>
                    Name <input type="text" />
                  </label>
                  <label>
                    Email <input type="email" />
                  </label>
                  <Dialog.Close>close dialog</Dialog.Close>
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>,
            shadowContainer,
          )
        : null}
    </div>
  );
};

export const InsideFormWithShadowingControls = () => (
  <>
    <form>
      <input name="children" aria-label="children" />
      <input name="firstElementChild" aria-label="firstElementChild" />
      <input name="nextElementSibling" aria-label="nextElementSibling" />
      <input name="localName" aria-label="localName" />
      <div aria-live="polite" data-testid="live-region" />
      <Dialog.Root>
        <Dialog.Trigger>open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className={styles.overlay} />
          <Dialog.Content className={styles.contentDefault} data-testid="dialog-content">
            <Dialog.Title>Confirm</Dialog.Title>
            <Dialog.Description>Content outside the dialog should be hidden.</Dialog.Description>
            <Dialog.Close>close</Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </form>
    {/* `parentNode` and `getAttribute` are left out since Playwright relies on
    them and breaks. They are covered by the unit tests instead. */}
    <div data-testid="outside-content">outside content</div>
    <form>
      <input name="setAttribute" aria-label="setAttribute" />
      <input name="removeAttribute" aria-label="removeAttribute" />
    </form>
  </>
);
