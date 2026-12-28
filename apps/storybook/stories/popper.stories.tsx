import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { Portal } from 'radix-ui';
import cx from 'clsx';
import { Popper } from 'radix-ui/internal';
import styles from './popper.stories.module.css';

export default { title: 'Utilities/Popper' };

export const Styled = () => {
  const [open, setOpen] = React.useState(false);
  return (
    <Scrollable>
      <Popper.Root>
        <Popper.Anchor className={styles.anchor} onClick={() => setOpen(true)}>
          open
        </Popper.Anchor>

        {open && (
          <Popper.Content className={styles.content} sideOffset={5}>
            <button onClick={() => setOpen(false)}>close</button>
            <Popper.Arrow className={styles.arrow} width={20} height={10} />
          </Popper.Content>
        )}
      </Popper.Root>
    </Scrollable>
  );
};

export const WithCustomArrow = () => {
  const [open, setOpen] = React.useState(false);
  return (
    <Scrollable>
      <Popper.Root>
        <Popper.Anchor className={styles.anchor} onClick={() => setOpen(true)}>
          open
        </Popper.Anchor>

        {open && (
          <Popper.Content className={styles.content} side="right" sideOffset={5}>
            <button onClick={() => setOpen(false)}>close</button>
            <Popper.Arrow asChild offset={20}>
              <CustomArrow width={20} height={10} />
            </Popper.Arrow>
          </Popper.Content>
        )}
      </Popper.Root>
    </Scrollable>
  );
};

export const Animated = () => {
  const [open, setOpen] = React.useState(false);

  return (
    <Scrollable>
      <Popper.Root>
        <Popper.Anchor className={styles.anchor} onClick={() => setOpen(true)}>
          open
        </Popper.Anchor>

        {open && (
          <Portal.Root asChild>
            <Popper.Content
              className={[styles.content, styles.animatedContent].join(' ')}
              sideOffset={5}
            >
              <button onClick={() => setOpen(false)}>close</button>
              <Popper.Arrow className={styles.arrow} width={20} height={10} offset={25} />
            </Popper.Content>
          </Portal.Root>
        )}
      </Popper.Root>
    </Scrollable>
  );
};

export const WithPortal = () => {
  const [open, setOpen] = React.useState(false);
  return (
    <Scrollable>
      <Popper.Root>
        <Popper.Anchor className={styles.anchor} onClick={() => setOpen(true)}>
          open
        </Popper.Anchor>

        {open && (
          <Portal.Root asChild>
            <Popper.Content className={styles.content} sideOffset={5}>
              <button onClick={() => setOpen(false)}>close</button>
              <Popper.Arrow className={styles.arrow} width={20} height={10} />
            </Popper.Content>
          </Portal.Root>
        )}
      </Popper.Root>
    </Scrollable>
  );
};

export const TransformOrigin = () => {
  const [side, setSide] = React.useState<'top' | 'right' | 'bottom' | 'left'>('right');
  const [align, setAlign] = React.useState<'start' | 'center' | 'end'>('start');
  const [dir, setDir] = React.useState<'ltr' | 'rtl'>('ltr');
  const [withArrow, setWithArrow] = React.useState(false);
  const [arrowPadding, setArrowPadding] = React.useState(0);

  return (
    <div style={{ minHeight: '200vh' }}>
      <label>
        Side
        <select value={side} onChange={(event) => setSide(event.target.value as typeof side)}>
          {Popper.SIDE_OPTIONS.map((side) => (
            <option key={side}>{side}</option>
          ))}
        </select>
      </label>
      <label>
        Align
        <select value={align} onChange={(event) => setAlign(event.target.value as typeof align)}>
          {Popper.ALIGN_OPTIONS.map((align) => (
            <option key={align}>{align}</option>
          ))}
        </select>
      </label>
      <label>
        Direction
        <select value={dir} onChange={(event) => setDir(event.target.value as typeof dir)}>
          <option value="ltr">ltr</option>
          <option value="rtl">rtl</option>
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          checked={withArrow}
          onChange={(event) => setWithArrow(event.target.checked)}
        />
        Arrow
      </label>
      <label>
        Arrow padding
        <input
          type="number"
          value={arrowPadding}
          onChange={(event) => setArrowPadding(Number(event.target.value))}
        />
      </label>
      <p>Scroll or resize to move the content against the viewport edges.</p>
      <Popper.Root>
        <Popper.Anchor
          data-testid="anchor"
          className={styles.anchor}
          style={{ position: 'absolute', left: '50%', top: '75vh', width: 20, height: 20 }}
        />
        <Portal.Root asChild>
          <Popper.Content
            data-testid="content"
            className={styles.content}
            side={side}
            align={align}
            dir={dir}
            arrowPadding={arrowPadding}
            style={{ width: 200, height: 160, boxSizing: 'border-box' }}
          >
            Content
            {withArrow && <Popper.Arrow data-testid="arrow" width={20} height={10} />}
          </Popper.Content>
        </Portal.Root>
      </Popper.Root>
    </div>
  );
};

export const WithSideBasedAnchorStyling = () => {
  const [open, setOpen] = React.useState(false);
  const [preferredSide, setPreferredSide] = React.useState<'top' | 'right' | 'bottom' | 'left'>(
    'top',
  );
  const [preferredAlign, setPreferredAlign] = React.useState<'start' | 'center' | 'end'>('start');
  return (
    <Scrollable>
      <div style={{ display: 'flex', gap: '4rem', flexDirection: 'column' }}>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <label>
            <span>Side</span>
            <select
              value={preferredSide}
              onChange={(e) =>
                setPreferredSide(e.target.value as 'top' | 'right' | 'bottom' | 'left')
              }
            >
              <option value="top">Top</option>
              <option value="right">Right</option>
              <option value="bottom">Bottom</option>
              <option value="left">Left</option>
            </select>
          </label>
          <label>
            <span>Align</span>
            <select
              value={preferredAlign}
              onChange={(e) => setPreferredAlign(e.target.value as 'start' | 'center' | 'end')}
            >
              <option value="start">Start</option>
              <option value="center">Center</option>
              <option value="end">End</option>
            </select>
          </label>
        </div>
        <Popper.Root>
          <Popper.Anchor
            className={cx(styles.anchor, styles.anchorFancy)}
            onClick={() => setOpen(true)}
          >
            open
          </Popper.Anchor>
          {open && (
            <Portal.Root asChild>
              <Popper.Content
                className={[styles.content, styles.animatedContent].join(' ')}
                sideOffset={5}
                side={preferredSide}
                align={preferredAlign}
              >
                <button onClick={() => setOpen(false)}>close</button>
                <Popper.Arrow className={styles.arrow} width={20} height={10} offset={25} />
              </Popper.Content>
            </Portal.Root>
          )}
        </Popper.Root>
      </div>
    </Scrollable>
  );
};

export const WithUpdatePositionStrategyAlways = () => {
  const [open, setOpen] = React.useState(false);
  const [left, setLeft] = React.useState(0);
  React.useEffect(() => {
    const intervalId = setInterval(() => {
      setLeft((prev) => (prev + 50) % 300);
    }, 500);
    return () => clearInterval(intervalId);
  }, []);
  return (
    <Scrollable>
      <Popper.Root>
        <Popper.Anchor
          className={styles.anchor}
          onClick={() => setOpen(true)}
          style={{ marginLeft: left }}
        >
          open
        </Popper.Anchor>

        {open && (
          <Portal.Root asChild>
            <Popper.Content
              className={styles.content}
              sideOffset={5}
              updatePositionStrategy="always"
            >
              <button onClick={() => setOpen(false)}>close</button>
              <Popper.Arrow className={styles.arrow} width={20} height={10} />
            </Popper.Content>
          </Portal.Root>
        )}
      </Popper.Root>
    </Scrollable>
  );
};

// Regression test for https://github.com/radix-ui/primitives/pull/3237

// When `hideWhenDetached` is set and no explicit `collisionBoundary` is passed,
// the `hide` middleware must detect the anchor being clipped by its scroll
// container, not just the viewport. The anchor below is scrolled out of its
// container while remaining inside the viewport, so the content should hide.
export const HideWhenDetachedInScrollContainer = () => {
  const [container, setContainer] = React.useState<HTMLDivElement | null>(null);
  return (
    <div style={{ paddingTop: 300, paddingLeft: 50 }}>
      <div
        ref={setContainer}
        data-testid="scroll-container"
        style={{ width: 300, height: 200, overflow: 'auto', border: '1px solid black' }}
      >
        <div style={{ height: 900, paddingTop: 20 }}>
          <Popper.Root>
            <Popper.Anchor
              data-testid="anchor"
              className={styles.anchor}
              style={{ width: 80, height: 40 }}
            >
              anchor
            </Popper.Anchor>
            {container && (
              <Portal.Root asChild>
                <Popper.Content
                  data-testid="content"
                  className={styles.content}
                  side="right"
                  sideOffset={5}
                  hideWhenDetached
                >
                  content
                </Popper.Content>
              </Portal.Root>
            )}
          </Popper.Root>
        </div>
      </div>
    </div>
  );
};

// When content is rendered via a custom portal into a transformed +
// overflow-clipping container and no explicit `collisionBoundary` is passed,
// the available size must be measured against the viewport (the documented
// default), NOT clamped to the portal host. Here the host is only 120px tall,
// so a correct `--radix-popper-available-height` should be far larger than
// that.
export const AvailableSizeWithCustomPortal = () => {
  const [host, setHost] = React.useState<HTMLDivElement | null>(null);
  return (
    <div style={{ padding: 50 }}>
      <Popper.Root>
        <Popper.Anchor
          data-testid="anchor"
          className={styles.anchor}
          style={{ width: 80, height: 40 }}
        >
          anchor
        </Popper.Anchor>
        {host &&
          ReactDOM.createPortal(
            <Popper.Content data-testid="content" className={styles.content} sideOffset={5}>
              content
            </Popper.Content>,
            host,
          )}
      </Popper.Root>

      {/* A custom portal host that both establishes a containing block (via
          `transform`) and clips its children (via `overflow: hidden`), which is
          what makes Floating UI treat it as a clipping ancestor. */}
      <div
        ref={setHost}
        data-testid="portal-host"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: 120,
          height: 120,
          overflow: 'hidden',
          transform: 'translateZ(0)',
        }}
      />
    </div>
  );
};

export const Chromatic = () => {
  const [scrollContainer1, setScrollContainer1] = React.useState<HTMLDivElement | null>(null);
  const [scrollContainer2, setScrollContainer2] = React.useState<HTMLDivElement | null>(null);

  return (
    <div style={{ paddingBottom: 500 }}>
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 150,

          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,

          backgroundColor: 'grey',
          border: '1px solid black',
        }}
      >
        <h1>In fixed header</h1>
        <Popper.Root>
          <Popper.Anchor className={anchorClass({ size: 'small' })}>1</Popper.Anchor>
          <Popper.Content className={contentClass({ size: 'small' })} sideOffset={5}>
            <Popper.Arrow className={styles.arrow} width={10} height={5} />1
          </Popper.Content>
        </Popper.Root>

        <Popper.Root>
          <Popper.Anchor className={anchorClass({ size: 'small' })}>2</Popper.Anchor>
          <Portal.Root asChild>
            <Popper.Content className={contentClass({ size: 'small' })} sideOffset={5}>
              <Popper.Arrow className={styles.arrow} width={10} height={5} />2 (portalled)
            </Popper.Content>
          </Portal.Root>
        </Popper.Root>
      </header>

      <div
        style={{
          marginTop: 100,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 150,
          border: '1px solid black',
        }}
      >
        <h1>In normal page flow</h1>
        <Popper.Root>
          <Popper.Anchor className={anchorClass({ size: 'small' })}>3</Popper.Anchor>
          <Popper.Content className={contentClass({ size: 'small' })} sideOffset={5}>
            <Popper.Arrow className={styles.arrow} width={10} height={5} />3
          </Popper.Content>
        </Popper.Root>

        <Popper.Root>
          <Popper.Anchor className={anchorClass({ size: 'small' })}>4</Popper.Anchor>
          <Portal.Root asChild>
            <Popper.Content className={contentClass({ size: 'small' })} sideOffset={5}>
              <Popper.Arrow className={styles.arrow} width={10} height={5} />4 (portalled)
            </Popper.Content>
          </Portal.Root>
        </Popper.Root>
      </div>

      <div
        style={{
          position: 'relative',
          marginTop: 50,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 150,
          border: '1px solid black',
        }}
      >
        <h1>In relative parent</h1>
        <Popper.Root>
          <Popper.Anchor className={anchorClass({ size: 'small' })}>5</Popper.Anchor>
          <Popper.Content className={contentClass({ size: 'small' })} sideOffset={5}>
            <Popper.Arrow className={styles.arrow} width={10} height={5} />5
          </Popper.Content>
        </Popper.Root>

        <Popper.Root>
          <Popper.Anchor className={anchorClass({ size: 'small' })}>6</Popper.Anchor>
          <Portal.Root asChild>
            <Popper.Content className={contentClass({ size: 'small' })} sideOffset={5}>
              <Popper.Arrow className={styles.arrow} width={10} height={5} />6 (portalled)
            </Popper.Content>
          </Portal.Root>
        </Popper.Root>
      </div>

      <div
        style={{
          marginTop: 50,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 150,
          border: '1px solid black',
          transform: 'translate3d(100px, 0, 0)',
        }}
      >
        <h1>In translated parent</h1>
        <Popper.Root>
          <Popper.Anchor className={anchorClass({ size: 'small' })}>7</Popper.Anchor>
          <Popper.Content className={contentClass({ size: 'small' })} sideOffset={5}>
            <Popper.Arrow className={styles.arrow} width={10} height={5} />7
          </Popper.Content>
        </Popper.Root>

        <Popper.Root>
          <Popper.Anchor className={anchorClass({ size: 'small' })}>8</Popper.Anchor>
          <Portal.Root asChild>
            <Popper.Content className={contentClass({ size: 'small' })} sideOffset={5}>
              <Popper.Arrow className={styles.arrow} width={10} height={5} />8 (portalled)
            </Popper.Content>
          </Portal.Root>
        </Popper.Root>
      </div>

      <div style={{ display: 'flex', gap: 100 }}>
        <div>
          <h1>In scrolling container</h1>
          <div
            ref={setScrollContainer1}
            style={{ width: 400, height: 600, overflow: 'auto', border: '1px solid black' }}
          >
            <div style={{ height: 2000 }}>
              {Array.from({ length: 10 }, (_, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 150,
                    paddingBottom: 100,
                  }}
                >
                  <Popper.Root>
                    <Popper.Anchor className={anchorClass({ size: 'small' })}>
                      9.{i + 1}
                    </Popper.Anchor>
                    <Popper.Content
                      className={contentClass({ size: 'small' })}
                      sideOffset={5}
                      hideWhenDetached
                      collisionBoundary={scrollContainer1}
                    >
                      <Popper.Arrow className={styles.arrow} width={10} height={5} />
                      9.{i + 1}
                    </Popper.Content>
                  </Popper.Root>

                  <Popper.Root>
                    <Popper.Anchor className={anchorClass({ size: 'small' })}>
                      10.{i + 1}
                    </Popper.Anchor>
                    <Portal.Root asChild>
                      <Popper.Content
                        className={contentClass({ size: 'small' })}
                        sideOffset={5}
                        hideWhenDetached
                        collisionBoundary={scrollContainer1}
                      >
                        <Popper.Arrow className={styles.arrow} width={10} height={5} />
                        10.{i + 1} (portalled)
                      </Popper.Content>
                    </Portal.Root>
                  </Popper.Root>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div>
          <h1>With position sticky</h1>
          <div
            ref={setScrollContainer2}
            style={{ width: 400, height: 600, overflow: 'auto', border: '1px solid black' }}
          >
            <div style={{ height: 2000 }}>
              {Array.from({ length: 10 }, (_, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 150,
                    paddingBottom: 100,
                    position: 'sticky',
                    top: 0,
                  }}
                >
                  <Popper.Root>
                    <Popper.Anchor className={anchorClass({ size: 'small' })}>
                      9.{i + 1}
                    </Popper.Anchor>
                    <Popper.Content
                      className={contentClass({ size: 'small' })}
                      sideOffset={5}
                      hideWhenDetached
                      collisionBoundary={scrollContainer2}
                    >
                      <Popper.Arrow className={styles.arrow} width={10} height={5} />
                      9.{i + 1}
                    </Popper.Content>
                  </Popper.Root>

                  <Popper.Root>
                    <Popper.Anchor className={anchorClass({ size: 'small' })}>
                      10.{i + 1}
                    </Popper.Anchor>
                    <Portal.Root asChild>
                      <Popper.Content
                        className={contentClass({ size: 'small' })}
                        sideOffset={5}
                        hideWhenDetached
                        collisionBoundary={scrollContainer2}
                      >
                        <Popper.Arrow className={styles.arrow} width={10} height={5} />
                        10.{i + 1} (portalled)
                      </Popper.Content>
                    </Portal.Root>
                  </Popper.Root>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div
        style={{
          marginTop: 50,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 150,
          border: '1px solid black',
        }}
      >
        <h1>Logical "start" alignment (LTR)</h1>
        <Popper.Root>
          <Popper.Anchor className={anchorClass({ size: 'small' })}>11</Popper.Anchor>
          <Popper.Content align="start" className={contentClass({ size: 'small' })} sideOffset={5}>
            <Popper.Arrow className={styles.arrow} width={10} height={5} />
            11
          </Popper.Content>
        </Popper.Root>

        <Popper.Root>
          <Popper.Anchor className={anchorClass({ size: 'small' })}>12</Popper.Anchor>
          <Portal.Root asChild>
            <Popper.Content
              align="start"
              className={contentClass({ size: 'small' })}
              sideOffset={5}
            >
              <Popper.Arrow className={styles.arrow} width={10} height={5} />
              12 (portalled)
            </Popper.Content>
          </Portal.Root>
        </Popper.Root>
      </div>
      <div
        style={{
          marginTop: 50,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 150,
          border: '1px solid black',
        }}
      >
        <h1>Logical "start" alignment (RTL)</h1>
        <Popper.Root>
          <Popper.Anchor className={anchorClass({ size: 'small' })}>13</Popper.Anchor>
          <Popper.Content
            align="start"
            className={contentClass({ size: 'small' })}
            sideOffset={5}
            dir="rtl"
          >
            <Popper.Arrow className={styles.arrow} width={10} height={5} />
            13
          </Popper.Content>
        </Popper.Root>

        <Popper.Root>
          <Popper.Anchor className={anchorClass({ size: 'small' })}>14</Popper.Anchor>
          <Portal.Root asChild>
            <Popper.Content
              align="start"
              className={contentClass({ size: 'small' })}
              sideOffset={5}
              dir="rtl"
            >
              <Popper.Arrow className={styles.arrow} width={10} height={5} />
              14 (portalled)
            </Popper.Content>
          </Portal.Root>
        </Popper.Root>
      </div>
    </div>
  );
};
Chromatic.parameters = { chromatic: { disable: false } };

// Both anchors sit at the bottom of the viewport with no room for the content
// below them. The default `collisionStrategy` (`"flip"`) moves the content to the
// opposite side, while `collisionStrategy="shift"` keeps it on the requested side
// and shifts it back into view.
export const CollisionStrategy = () => (
  <div
    style={{
      position: 'fixed',
      bottom: 20,
      left: 0,
      right: 0,
      display: 'flex',
      justifyContent: 'space-around',
    }}
  >
    <Popper.Root>
      <Popper.Anchor data-testid="flip-anchor" className={anchorClass({ size: 'small' })}>
        flip
      </Popper.Anchor>
      <Popper.Content
        data-testid="flip-content"
        className={contentClass({ size: 'large' })}
        sideOffset={5}
      >
        flip
        <Popper.Arrow className={styles.arrow} width={20} height={10} />
      </Popper.Content>
    </Popper.Root>

    <Popper.Root>
      <Popper.Anchor data-testid="shift-anchor" className={anchorClass({ size: 'small' })}>
        shift
      </Popper.Anchor>
      <Popper.Content
        data-testid="shift-content"
        className={contentClass({ size: 'large' })}
        sideOffset={5}
        collisionStrategy="shift"
      >
        shift
        <Popper.Arrow className={styles.arrow} width={20} height={10} />
      </Popper.Content>
    </Popper.Root>
  </div>
);

const Scrollable = (props: any) => (
  <div
    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '200vh' }}
    {...props}
  />
);

const CustomArrow = (props: any) => (
  <div
    {...props}
    style={{
      ...props.style,
      width: 20,
      height: 10,
      borderBottomLeftRadius: 10,
      borderBottomRightRadius: 10,
      backgroundColor: 'tomato',
    }}
  />
);

function anchorClass(props: { size: 'small' | 'large' }) {
  return [
    styles.anchor,
    props.size === 'small' && styles.anchorSmall,
    props.size === 'large' && styles.anchorLarge,
  ]
    .filter(Boolean)
    .join(' ');
}

function contentClass(props: { size: 'small' | 'large' }) {
  return [
    styles.content,
    props.size === 'small' && styles.contentSmall,
    props.size === 'large' && styles.contentLarge,
  ]
    .filter(Boolean)
    .join(' ');
}
