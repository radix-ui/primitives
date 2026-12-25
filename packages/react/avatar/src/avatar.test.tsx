import { axe } from 'vitest-axe';
import type { RenderResult } from '@testing-library/react';
import { cleanup, render, waitFor, fireEvent, screen } from '@testing-library/react';
import * as Avatar from './avatar';
import * as React from 'react';
import { renderToString } from 'react-dom/server';
import {
  afterEach,
  describe,
  it,
  beforeAll,
  afterAll,
  beforeEach,
  vi,
  expect,
  expectTypeOf,
} from 'vitest';

const ROOT_TEST_ID = 'avatar-root';
const FALLBACK_TEXT = 'AB';
const IMAGE_ALT_TEXT = 'Fake Avatar';
const DELAY = 300;
const cache = new Set<string>();

describe('given an Avatar with fallback and no image', () => {
  afterEach(cleanup);

  const ui = (
    <Avatar.Root data-testid={ROOT_TEST_ID}>
      <Avatar.Fallback>{FALLBACK_TEXT}</Avatar.Fallback>
    </Avatar.Root>
  );

  it('should have no accessibility violations', async () => {
    const rendered = render(ui);
    expect(await axe(rendered.container)).toHaveNoViolations();
  });

  it('should work with SSR', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    container.innerHTML = renderToString(ui);
    const rendered = render(ui, { hydrate: true, container });
    const fallback = rendered.queryByText(FALLBACK_TEXT);
    expect(fallback).toBeInTheDocument();
  });
});

describe('given an Avatar with fallback and an image', () => {
  let rendered: RenderResult;
  let image: HTMLElement | null = null;
  const originalGlobalImage = window.Image;
  const ui = (src?: string) => (
    <Avatar.Root data-testid={ROOT_TEST_ID}>
      <Avatar.Fallback>{FALLBACK_TEXT}</Avatar.Fallback>
      <Avatar.Image src={src} alt={IMAGE_ALT_TEXT} />
    </Avatar.Root>
  );

  beforeAll(() => {
    (window.Image as any) = MockImage;
  });

  afterAll(() => {
    window.Image = originalGlobalImage;
    vi.restoreAllMocks();
  });

  afterEach(cleanup);

  beforeEach(() => {
    cache.clear();
    rendered = render(ui('/test.png'));
  });

  it('should render the fallback initially', () => {
    const fallback = rendered.queryByText(FALLBACK_TEXT);
    expect(fallback).toBeInTheDocument();
  });

  it('should not render the image initially', () => {
    image = rendered.queryByRole('img');
    expect(image).not.toBeInTheDocument();
  });

  it('should render the image after it has loaded', async () => {
    image = await rendered.findByRole('img');
    expect(image).toBeInTheDocument();
  });

  it('should have alt text on the image', async () => {
    image = await rendered.findByAltText(IMAGE_ALT_TEXT);
    expect(image).toBeInTheDocument();
  });

  it('does not leak event listeners', async () => {
    rendered.unmount();
    const addEventListenerSpy = vi.spyOn(window.Image.prototype, 'addEventListener');
    const removeEventListenerSpy = vi.spyOn(window.Image.prototype, 'removeEventListener');
    rendered = render(ui('/test.png'));
    rendered.unmount();
    expect(addEventListenerSpy.mock.calls.length).toEqual(removeEventListenerSpy.mock.calls.length);
  });

  it('can handle changing src', async () => {
    image = await rendered.findByRole('img');
    expect(image).toBeInTheDocument();
    rendered.rerender(ui('/test2.png'));
    image = rendered.queryByRole('img');
    expect(image).not.toBeInTheDocument();
    image = await rendered.findByRole('img');
    expect(image).toBeInTheDocument();
  });

  it('should render the image immediately after it is cached', async () => {
    image = await rendered.findByRole('img');
    expect(image).toBeInTheDocument();

    rendered.unmount();
    rendered = render(ui('/test.png'));
    image = rendered.queryByRole('img');
    expect(image).toBeInTheDocument();
  });

  it('should not render image with no src', async () => {
    rendered.rerender(ui());
    image = rendered.queryByRole('img');
    expect(image).not.toBeInTheDocument();
    rendered.unmount();
    rendered = render(ui());
    image = rendered.queryByRole('img');
    expect(image).not.toBeInTheDocument();
  });

  it('should not render image with empty string as src', async () => {
    rendered.rerender(ui(''));
    image = rendered.queryByRole('img');
    expect(image).not.toBeInTheDocument();
    rendered.unmount();
    rendered = render(ui(''));
    image = rendered.queryByRole('img');
    expect(image).not.toBeInTheDocument();
  });

  it('should render the fallback again after a loaded image unmounts', async () => {
    const conditionalUi = (showImage: boolean) => (
      <Avatar.Root data-testid={ROOT_TEST_ID}>
        <Avatar.Fallback>{FALLBACK_TEXT}</Avatar.Fallback>
        {showImage ? <Avatar.Image src="/test.png" alt={IMAGE_ALT_TEXT} /> : null}
      </Avatar.Root>
    );
    rendered.unmount();
    rendered = render(conditionalUi(true));

    image = await rendered.findByRole('img');
    expect(image).toBeInTheDocument();
    expect(rendered.queryByText(FALLBACK_TEXT)).not.toBeInTheDocument();

    rendered.rerender(conditionalUi(false));
    image = rendered.queryByRole('img');
    expect(image).not.toBeInTheDocument();
    expect(rendered.queryByText(FALLBACK_TEXT)).toBeInTheDocument();
  });

  it('should show fallback if image has no data', async () => {
    rendered.unmount();
    const spy = vi.spyOn(window.Image.prototype, 'naturalWidth', 'get');
    spy.mockReturnValue(0);
    rendered = render(ui('/test.png'));
    const fallback = rendered.queryByText(FALLBACK_TEXT);
    expect(fallback).toBeInTheDocument();
    spy.mockRestore();
  });

  it('should show the fallback if a loaded image reports no natural size', async () => {
    rendered.unmount();
    const spy = vi.spyOn(window.Image.prototype, 'naturalWidth', 'get').mockReturnValue(0);
    const onLoadingStatusChange = vi.fn();
    rendered = render(
      <Avatar.Root data-testid={ROOT_TEST_ID}>
        <Avatar.Fallback>{FALLBACK_TEXT}</Avatar.Fallback>
        <Avatar.Image
          src="/no-size.png"
          alt={IMAGE_ALT_TEXT}
          onLoadingStatusChange={onLoadingStatusChange}
        />
      </Avatar.Root>,
    );

    // The image dispatches `load`, but because its natural size is 0 we treat it as an error.
    await waitFor(() => expect(onLoadingStatusChange).toHaveBeenCalledWith('error'));
    expect(rendered.queryByRole('img')).not.toBeInTheDocument();
    expect(rendered.queryByText(FALLBACK_TEXT)).toBeInTheDocument();
    spy.mockRestore();
  });

  describe('onLoadingStatusChange', () => {
    const renderWithCallback = (src?: string) => {
      const onLoadingStatusChange = vi.fn();
      rendered.unmount();
      rendered = render(
        <Avatar.Root data-testid={ROOT_TEST_ID}>
          <Avatar.Fallback>{FALLBACK_TEXT}</Avatar.Fallback>
          <Avatar.Image
            src={src}
            alt={IMAGE_ALT_TEXT}
            onLoadingStatusChange={onLoadingStatusChange}
          />
        </Avatar.Root>,
      );
      return onLoadingStatusChange;
    };

    it('is called with "loaded" once the image loads', async () => {
      const onLoadingStatusChange = renderWithCallback('/test.png');
      await rendered.findByRole('img');
      expect(onLoadingStatusChange).toHaveBeenCalledWith('loaded');
    });

    it('is called with "error" when there is no src', async () => {
      const onLoadingStatusChange = renderWithCallback();
      await waitFor(() => expect(onLoadingStatusChange).toHaveBeenCalledWith('error'));
    });

    it('is not called with "idle" while the image is mounted', async () => {
      const onLoadingStatusChange = renderWithCallback('/test.png');
      await rendered.findByRole('img');
      expect(onLoadingStatusChange).not.toHaveBeenCalledWith('idle');
    });
  });

  describe('SSR', () => {
    afterEach(cleanup);

    function renderAndHydrate(ui: React.ReactElement) {
      const container = document.createElement('div');
      document.body.appendChild(container);
      container.innerHTML = renderToString(ui);
      return render(ui, { hydrate: true, container });
    }

    it('can render with working image', async () => {
      const rendered = renderAndHydrate(ui('/test.png'));
      let image = rendered.queryByRole('img');
      expect(image).not.toBeInTheDocument();

      image = await rendered.findByRole('img');
      expect(image).toBeInTheDocument();
    });

    it('can render with no src', () => {
      const rendered = renderAndHydrate(ui());
      const image = rendered.queryByRole('img');
      expect(image).not.toBeInTheDocument();
      const fallback = rendered.queryByText(FALLBACK_TEXT);
      expect(fallback).toBeInTheDocument();
    });
  });
});

describe('given an Avatar with fallback and delayed render', () => {
  let rendered: RenderResult;
  let fallback: HTMLElement | null;

  beforeEach(() => {
    rendered = render(
      <Avatar.Root data-testid={ROOT_TEST_ID}>
        <Avatar.Fallback delayMs={DELAY}>{FALLBACK_TEXT}</Avatar.Fallback>
      </Avatar.Root>,
    );
  });

  afterEach(cleanup);

  it('should not render a fallback immediately', () => {
    fallback = rendered.queryByText(FALLBACK_TEXT);
    expect(fallback).not.toBeInTheDocument();
  });

  it('should render a fallback after the delay', async () => {
    fallback = rendered.queryByText(FALLBACK_TEXT);
    expect(fallback).not.toBeInTheDocument();
    fallback = await rendered.findByText(FALLBACK_TEXT);
    expect(fallback).toBeInTheDocument();
  });
});

describe('given an Avatar with an image that only works when referrerPolicy=no-referrer', () => {
  let rendered: RenderResult;
  const originalGlobalImage = window.Image;
  const ui = (src?: string, referrerPolicy?: React.HTMLAttributeReferrerPolicy) => (
    <Avatar.Root data-testid={ROOT_TEST_ID}>
      <Avatar.Fallback>{FALLBACK_TEXT}</Avatar.Fallback>
      <Avatar.Image src={src} alt={IMAGE_ALT_TEXT} referrerPolicy={referrerPolicy} />
    </Avatar.Root>
  );

  beforeAll(() => {
    (window.Image as any) = class MockNoReferrerImage extends MockImage {
      referrerPolicy: string | undefined;

      onSrcChange() {
        setTimeout(() => {
          if (this.referrerPolicy === 'no-referrer') {
            // Mirror real browsers: mark the image complete before `load` fires.
            cache.add(this.src);
            this.dispatchEvent(new Event('load'));
          } else {
            this.dispatchEvent(new Event('error'));
          }
        }, DELAY);
      }
    };
  });

  afterAll(() => {
    window.Image = originalGlobalImage;
    vi.restoreAllMocks();
  });

  afterEach(cleanup);

  describe('referrerPolicy=no-referrer', () => {
    beforeEach(() => {
      cache.clear();
      rendered = render(ui('/test.png', 'no-referrer'));
    });

    it('should render the fallback initially', () => {
      const fallback = rendered.queryByText(FALLBACK_TEXT);
      expect(fallback).toBeInTheDocument();
    });

    it('should not render the image initially', () => {
      const image = rendered.queryByRole('img');
      expect(image).not.toBeInTheDocument();
    });

    it('should render the image after it has loaded', async () => {
      const image = await rendered.findByRole('img');
      expect(image).toBeInTheDocument();
    });

    it('should have alt text on the image', async () => {
      const image = await rendered.findByAltText(IMAGE_ALT_TEXT);
      expect(image).toBeInTheDocument();
    });
  });

  describe('referrerPolicy=origin', () => {
    beforeEach(() => {
      cache.clear();
      rendered = render(ui('/test.png', 'origin'));
    });

    it('should render the fallback initially', () => {
      const fallback = rendered.queryByText(FALLBACK_TEXT);
      expect(fallback).toBeInTheDocument();
    });

    it('should never render the image', async () => {
      try {
        await waitFor(() => rendered.getByRole('img'), {
          timeout: DELAY + 100,
        });
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).name).toBe('TestingLibraryElementError');
        expect((error as Error).message).toContain('Unable to find role="img"');
      }
    });
  });
});

describe('given an Avatar with multiple images (development)', () => {
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'development');
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('warns that multiple images are not supported', async () => {
    render(
      <Avatar.Root data-testid={ROOT_TEST_ID}>
        <Avatar.Fallback>{FALLBACK_TEXT}</Avatar.Fallback>
        <Avatar.Image src="/a.png" alt="a" />
        <Avatar.Image src="/b.png" alt="b" />
      </Avatar.Root>,
    );

    await waitFor(() =>
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('multiple were detected')),
    );
  });

  it('does not warn for a single image', () => {
    render(
      <Avatar.Root data-testid={ROOT_TEST_ID}>
        <Avatar.Fallback>{FALLBACK_TEXT}</Avatar.Fallback>
        <Avatar.Image src="/a.png" alt="a" />
      </Avatar.Root>,
    );

    expect(warnSpy).not.toHaveBeenCalled();
  });
});

describe('given an Avatar with a native image', () => {
  afterEach(cleanup);

  const ui = (showImage: boolean) => (
    <Avatar.Root data-testid={ROOT_TEST_ID}>
      <Avatar.Fallback>{FALLBACK_TEXT}</Avatar.Fallback>
      {showImage ? <Avatar.Image mode="native" src="/test.png" alt={IMAGE_ALT_TEXT} /> : null}
    </Avatar.Root>
  );

  it('renders the image element unconditionally', () => {
    const rendered = render(ui(true));
    expect(rendered.queryByRole('img')).toBeInTheDocument();
  });

  it('resolves to "loaded" for a cached image', async () => {
    // Mirror a cached image
    const completeSpy = vi
      .spyOn(window.HTMLImageElement.prototype, 'complete', 'get')
      .mockReturnValue(true);
    const naturalWidthSpy = vi
      .spyOn(window.HTMLImageElement.prototype, 'naturalWidth', 'get')
      .mockReturnValue(300);

    const rendered = render(ui(true));
    const image = rendered.getByRole('img');

    await waitFor(() =>
      expect(image).toHaveAttribute('data-radix-avatar-loading-status', 'loaded'),
    );
    expect(rendered.queryByText(FALLBACK_TEXT)).not.toBeInTheDocument();

    completeSpy.mockRestore();
    naturalWidthSpy.mockRestore();
  });

  it('resolves to "error" for a cached image with no natural size', async () => {
    const completeSpy = vi
      .spyOn(window.HTMLImageElement.prototype, 'complete', 'get')
      .mockReturnValue(true);
    const naturalWidthSpy = vi
      .spyOn(window.HTMLImageElement.prototype, 'naturalWidth', 'get')
      .mockReturnValue(0);

    const rendered = render(ui(true));
    const image = rendered.getByRole('img');

    await waitFor(() => expect(image).toHaveAttribute('data-radix-avatar-loading-status', 'error'));
    expect(rendered.queryByText(FALLBACK_TEXT)).toBeInTheDocument();

    completeSpy.mockRestore();
    naturalWidthSpy.mockRestore();
  });

  it('should render the fallback again after a loaded image unmounts', async () => {
    const completeSpy = vi
      .spyOn(window.HTMLImageElement.prototype, 'complete', 'get')
      .mockReturnValue(true);
    const naturalWidthSpy = vi
      .spyOn(window.HTMLImageElement.prototype, 'naturalWidth', 'get')
      .mockReturnValue(300);

    const rendered = render(ui(true));
    const image = rendered.getByRole('img');

    fireEvent.load(image);
    await waitFor(() => expect(rendered.queryByText(FALLBACK_TEXT)).not.toBeInTheDocument());

    rendered.rerender(ui(false));
    expect(rendered.queryByRole('img')).not.toBeInTheDocument();
    expect(rendered.queryByText(FALLBACK_TEXT)).toBeInTheDocument();

    completeSpy.mockRestore();
    naturalWidthSpy.mockRestore();
  });
});

describe('given an Avatar with a custom image', () => {
  afterEach(cleanup);

  const ui = (showImage: boolean) => (
    <Avatar.Root data-testid={ROOT_TEST_ID}>
      <Avatar.Fallback>{FALLBACK_TEXT}</Avatar.Fallback>
      {showImage ? <CustomImage /> : null}
    </Avatar.Root>
  );

  it('should render the fallback again after a loaded image unmounts', () => {
    const rendered = render(ui(true));
    expect(rendered.queryByText(FALLBACK_TEXT)).toBeInTheDocument();

    fireEvent.load(rendered.getByRole('img'));
    expect(rendered.queryByText(FALLBACK_TEXT)).not.toBeInTheDocument();

    rendered.rerender(ui(false));
    expect(rendered.queryByRole('img')).not.toBeInTheDocument();
    expect(rendered.queryByText(FALLBACK_TEXT)).toBeInTheDocument();
  });

  it('should not reuse the status of a previous image', () => {
    const keyedUi = (key: string) => (
      <Avatar.Root data-testid={ROOT_TEST_ID}>
        <Avatar.Fallback>{FALLBACK_TEXT}</Avatar.Fallback>
        <CustomImage key={key} />
      </Avatar.Root>
    );
    const rendered = render(keyedUi('a'));
    fireEvent.load(rendered.getByRole('img'));
    expect(rendered.queryByText(FALLBACK_TEXT)).not.toBeInTheDocument();

    rendered.rerender(keyedUi('b'));
    expect(rendered.getByRole('img')).toHaveAttribute('data-loading-status', 'idle');
    expect(rendered.queryByText(FALLBACK_TEXT)).toBeInTheDocument();
  });
});

describe('given an Avatar with an image inside an <Activity>', () => {
  const originalGlobalImage = window.Image;

  beforeEach(() => {
    (window.Image as any) = CachedImage;
    vi.spyOn(window.HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
    vi.spyOn(window.HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(300);
  });

  afterEach(() => {
    cleanup();
    window.Image = originalGlobalImage;
    vi.restoreAllMocks();
  });

  describe.each([
    { mode: 'default', Image: DefaultImage },
    { mode: 'native', Image: NativeImage },
    { mode: 'custom', Image: CustomImage },
  ])('with mode=$mode', ({ Image }) => {
    const ui = (
      activityMode: 'visible' | 'hidden',
      onLoadingStatusChange?: Avatar.AvatarImageProps['onLoadingStatusChange'],
    ) => (
      <Avatar.Root data-testid={ROOT_TEST_ID}>
        <Avatar.Fallback>{FALLBACK_TEXT}</Avatar.Fallback>
        <React.Activity mode={activityMode}>
          <Image onLoadingStatusChange={onLoadingStatusChange} />
        </React.Activity>
      </Avatar.Root>
    );

    it('should render the fallback while the image is hidden', () => {
      const rendered = render(ui('visible'));
      fireEvent.load(rendered.getByRole('img'));
      expect(rendered.queryByText(FALLBACK_TEXT)).not.toBeInTheDocument();

      rendered.rerender(ui('hidden'));
      expect(rendered.queryByRole('img')).not.toBeInTheDocument();
      expect(rendered.queryByText(FALLBACK_TEXT)).toBeInTheDocument();

      // A preserved `img` element does not dispatch another `load` event when it is shown again
      rendered.rerender(ui('visible'));
      expect(rendered.queryByRole('img')).toBeInTheDocument();
      expect(rendered.queryByText(FALLBACK_TEXT)).not.toBeInTheDocument();
    });

    it('should keep the fallback if the image loads while hidden', () => {
      const rendered = render(ui('hidden'));
      const hiddenImage = rendered.queryByRole('img', { hidden: true });
      // `default` mode does not render an `img` element until it is visible
      if (hiddenImage) {
        fireEvent.load(hiddenImage);
      }
      expect(rendered.queryByText(FALLBACK_TEXT)).toBeInTheDocument();

      rendered.rerender(ui('visible'));
      expect(rendered.queryByRole('img')).toBeInTheDocument();
      expect(rendered.queryByText(FALLBACK_TEXT)).not.toBeInTheDocument();
    });

    it('should not call `onLoadingStatusChange` when a loaded image is hidden and shown', () => {
      const onLoadingStatusChange = vi.fn();
      const rendered = render(ui('visible', onLoadingStatusChange));
      fireEvent.load(rendered.getByRole('img'));
      expect(onLoadingStatusChange).toHaveBeenLastCalledWith('loaded');
      onLoadingStatusChange.mockClear();

      rendered.rerender(ui('hidden', onLoadingStatusChange));
      rendered.rerender(ui('visible', onLoadingStatusChange));
      expect(onLoadingStatusChange).not.toHaveBeenCalled();
    });

    it('should settle when the ref and status callback change on every render', () => {
      function StatefulAvatar({ activityMode }: { activityMode: 'visible' | 'hidden' }) {
        const [statuses, setStatuses] = React.useState<string[]>([]);
        return (
          <Avatar.Root data-testid={ROOT_TEST_ID} data-statuses={statuses.join(' ')}>
            <Avatar.Fallback>{FALLBACK_TEXT}</Avatar.Fallback>
            <React.Activity mode={activityMode}>
              <Image
                ref={() => {}}
                onLoadingStatusChange={(status) => setStatuses((prev) => [...prev, status])}
              />
            </React.Activity>
          </Avatar.Root>
        );
      }
      const strictUi = (activityMode: 'visible' | 'hidden') => (
        <React.StrictMode>
          <StatefulAvatar activityMode={activityMode} />
        </React.StrictMode>
      );

      const rendered = render(strictUi('visible'));
      fireEvent.load(rendered.getByRole('img'));
      rendered.rerender(strictUi('hidden'));
      rendered.rerender(strictUi('visible'));

      expect(rendered.getByTestId(ROOT_TEST_ID)).toHaveAttribute('data-statuses', 'loaded');
      expect(rendered.queryByText(FALLBACK_TEXT)).not.toBeInTheDocument();
    });
  });
});

// Checked by `types:check:test`
describe('Avatar.Image types', () => {
  it('supports wrappers that extend or omit from its props', () => {
    interface ExtendedProps extends Avatar.AvatarImageProps {
      size?: number;
    }
    interface ExtendedComponentProps extends React.ComponentProps<typeof Avatar.Image> {
      size?: number;
    }
    type OmittedProps = Omit<Avatar.AvatarImageProps, 'className'>;
    type OmittedComponentProps = Omit<
      React.ComponentPropsWithoutRef<typeof Avatar.Image>,
      'className'
    >;

    void ((props: ExtendedProps) => <Avatar.Image {...props} />);
    void ((props: ExtendedComponentProps) => <Avatar.Image {...props} />);
    void ((props: OmittedProps) => <Avatar.Image {...props} className="image" />);
    void ((props: OmittedComponentProps) => <Avatar.Image {...props} className="image" />);

    expectTypeOf<React.ComponentProps<typeof Avatar.Image>>().toEqualTypeOf<
      Avatar.AvatarImageProps & React.RefAttributes<HTMLImageElement>
    >();
  });

  it('supports wrappers for custom mode and for every mode', () => {
    type AnyModeProps = Avatar.AvatarImageProps | Avatar.AvatarImageCustomModeProps;

    void ((props: Avatar.AvatarImageCustomModeProps) => <Avatar.Image {...props} />);
    void ((props: AnyModeProps) => <Avatar.Image {...props} />);
  });

  it('only accepts `render` in custom mode', () => {
    void (
      <Avatar.Image
        mode="custom"
        render={({ props, ref, context }) => {
          expectTypeOf(ref).toEqualTypeOf<React.Ref<HTMLImageElement> | undefined>();
          expectTypeOf(context.loadingStatus).toEqualTypeOf<
            'idle' | 'loading' | 'loaded' | 'error'
          >();
          return <img {...props} ref={ref} alt={props.alt} />;
        }}
      />
    );
    // @ts-expect-error `render` is required in custom mode
    void (<Avatar.Image mode="custom" />);
    // @ts-expect-error `render` is not supported in native mode
    void (<Avatar.Image mode="native" render={() => null} />);
    // @ts-expect-error `render` is not supported in default mode
    void (<Avatar.Image render={() => null} />);
  });
});

type TestImageProps = Pick<Avatar.AvatarImageProps, 'onLoadingStatusChange'> & {
  ref?: React.Ref<HTMLImageElement>;
};

function DefaultImage(props: TestImageProps) {
  return <Avatar.Image {...props} src="/test.png" alt={IMAGE_ALT_TEXT} />;
}

function NativeImage(props: TestImageProps) {
  return <Avatar.Image {...props} mode="native" src="/test.png" alt={IMAGE_ALT_TEXT} />;
}

function CustomImage(props: TestImageProps) {
  return (
    <Avatar.Image
      {...props}
      mode="custom"
      src="/test.png"
      alt={IMAGE_ALT_TEXT}
      render={({ props, ref, context }) => (
        <img
          {...props}
          ref={ref}
          alt={props.alt}
          data-loading-status={context.loadingStatus}
          onLoad={() => context.onLoadingStatusChange('loaded')}
          onError={() => context.onLoadingStatusChange('error')}
        />
      )}
    />
  );
}

// jsdom never loads images, so `Avatar.Image` would stay unmounted without a stand-in.
class CachedImage extends EventTarget {
  src = '';
  crossOrigin: string | null = null;
  referrerPolicy = '';
  complete = true;
  naturalWidth = 300;
}

class MockImage extends EventTarget {
  _src: string = '';

  constructor() {
    super();
    return this;
  }

  get src() {
    return this._src;
  }

  set src(src: string) {
    if (!src) {
      return;
    }
    this._src = src;
    this.onSrcChange();
  }

  get complete() {
    return !this.src || cache.has(this.src);
  }

  get naturalWidth() {
    return this.complete ? 300 : 0;
  }

  onSrcChange() {
    setTimeout(() => {
      // Mirror real browsers: the image is `complete` (and `naturalWidth` is
      // populated) before the `load` event fires.
      cache.add(this.src);
      this.dispatchEvent(new Event('load'));
    }, DELAY);
  }
}

describe('Avatar.Root', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Avatar.Root
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <Avatar.Fallback>AB</Avatar.Fallback>
      </Avatar.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root).toHaveClass('custom-class');
    expect(root.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(root);

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Avatar.Root
        asChild
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <article>
          <Avatar.Fallback>AB</Avatar.Fallback>
        </article>
      </Avatar.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('ARTICLE');
    expect(root).toHaveClass('custom-class');
    expect(root.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(root);

    expect(screen.getByText('AB')).toBeInTheDocument();

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Avatar.Image', () => {
  afterEach(cleanup);

  const originalImage = window.Image;
  beforeAll(() => {
    (window.Image as any) = CachedImage;
  });
  afterAll(() => {
    window.Image = originalImage;
  });

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLImageElement>();
    const onClick = vi.fn();

    render(
      <Avatar.Root>
        <Avatar.Image
          src="/avatar.png"
          alt="Avatar"
          ref={ref}
          data-testid="image"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        />
      </Avatar.Root>,
    );

    const image = screen.getByTestId('image');
    expect(image).toHaveClass('custom-class');
    expect(image.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(image);

    fireEvent.click(image);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLImageElement>();
    const onClick = vi.fn();

    render(
      <Avatar.Root>
        <Avatar.Image
          src="/avatar.png"
          asChild
          ref={ref}
          data-testid="image"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <img alt="Avatar" />
        </Avatar.Image>
      </Avatar.Root>,
    );

    const image = screen.getByTestId('image');
    expect(image.tagName).toBe('IMG');
    expect(image).toHaveAttribute('src', '/avatar.png');
    expect(image).toHaveClass('custom-class');
    expect(image.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(image);

    fireEvent.click(image);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('Avatar.Fallback', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Avatar.Root>
        <Avatar.Fallback
          ref={ref}
          data-testid="fallback"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          AB
        </Avatar.Fallback>
      </Avatar.Root>,
    );

    const fallback = screen.getByTestId('fallback');
    expect(fallback).toHaveClass('custom-class');
    expect(fallback.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(fallback);

    fireEvent.click(fallback);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <Avatar.Root>
        <Avatar.Fallback
          asChild
          ref={ref}
          data-testid="fallback"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <article>AB</article>
        </Avatar.Fallback>
      </Avatar.Root>,
    );

    const fallback = screen.getByTestId('fallback');
    expect(fallback.tagName).toBe('ARTICLE');
    expect(fallback).toHaveClass('custom-class');
    expect(fallback.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(fallback);

    fireEvent.click(fallback);
    expect(onClick).toHaveBeenCalled();
  });
});
