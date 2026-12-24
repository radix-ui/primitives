import { axe } from 'vitest-axe';
import type { RenderResult } from '@testing-library/react';
import { cleanup, render, waitFor, fireEvent, screen } from '@testing-library/react';
import * as Avatar from './avatar';
import * as React from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, it, beforeAll, afterAll, beforeEach, vi, expect } from 'vitest';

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

describe('given an Avatar with lazy auto-sized sources', () => {
  afterEach(cleanup);

  const renderAvatar = (srcSet: string, onLoad = vi.fn()) => {
    const ref = React.createRef<HTMLImageElement>();
    const onLoadingStatusChange = vi.fn();
    const rendered = render(
      <Avatar.Root>
        <Avatar.Fallback>{FALLBACK_TEXT}</Avatar.Fallback>
        <Avatar.Image
          ref={ref}
          alt={IMAGE_ALT_TEXT}
          loading="lazy"
          sizes="auto, 100vw"
          srcSet={srcSet}
          style={{ width: 48 }}
          onLoad={onLoad}
          onLoadingStatusChange={onLoadingStatusChange}
        />
      </Avatar.Root>,
    );
    return { ...rendered, ref, onLoad, onLoadingStatusChange };
  };

  it('allows the mounted image to select a source while keeping the fallback visible', () => {
    const { ref, onLoad, onLoadingStatusChange } = renderAvatar(
      '/small.png 256w, /large.png 1024w',
    );
    const img = ref.current;
    if (!img) throw new Error('Expected a mounted lazy image');
    expect(img).toBeInTheDocument();
    expect(img).toHaveStyle({ width: '48px', visibility: 'hidden' });
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText(FALLBACK_TEXT)).toBeInTheDocument();

    Object.defineProperties(img, { complete: { value: true }, naturalWidth: { value: 256 } });
    fireEvent.load(img);

    expect(screen.getByRole('img')).toBe(img);
    expect(img).toHaveStyle({ width: '48px' });
    expect(img.style.visibility).toBe('');
    expect(screen.queryByText(FALLBACK_TEXT)).toBeNull();
    expect(onLoad).toHaveBeenCalledOnce();
    expect(onLoadingStatusChange).toHaveBeenCalledWith('loaded');
  });

  it('retains the fallback when the chosen source fails', () => {
    const { ref, onLoadingStatusChange } = renderAvatar('/broken.png 256w');
    expect(ref.current).toBeInTheDocument();

    const img = ref.current;
    if (!img) throw new Error('Expected a mounted lazy image');
    fireEvent.error(img);

    expect(screen.queryByRole('img')).toBeNull();
    expect(img).not.toBeInTheDocument();
    expect(ref.current).toBeNull();
    expect(screen.getByText(FALLBACK_TEXT)).toBeInTheDocument();
    expect(onLoadingStatusChange).toHaveBeenCalledWith('error');
  });

  it('removes a failed slotted image even when its child overrides hiding props', () => {
    const rendered = render(
      <Avatar.Root>
        <Avatar.Fallback>{FALLBACK_TEXT}</Avatar.Fallback>
        <Avatar.Image asChild loading="lazy" sizes="auto" srcSet="/broken.png 256w">
          <img alt={IMAGE_ALT_TEXT} style={{ visibility: 'visible' }} aria-hidden={false} />
        </Avatar.Image>
      </Avatar.Root>,
    );
    const img = rendered.container.querySelector('img');
    if (!img) throw new Error('Expected mounted image');
    fireEvent.error(img);
    expect(img).not.toBeInTheDocument();
    expect(screen.getByText(FALLBACK_TEXT)).toBeInTheDocument();
  });

  it('tries a new source after failure, including returning to a previous source', () => {
    const ref = React.createRef<HTMLImageElement>();
    const ui = (srcSet: string) => (
      <Avatar.Root>
        <Avatar.Fallback>{FALLBACK_TEXT}</Avatar.Fallback>
        <Avatar.Image ref={ref} alt={IMAGE_ALT_TEXT} loading="lazy" sizes="auto" srcSet={srcSet} />
      </Avatar.Root>
    );
    const rendered = render(ui('/broken.png 256w'));
    const failed = ref.current;
    if (!failed) throw new Error('Expected mounted image');
    fireEvent.error(failed);
    expect(ref.current).toBeNull();

    rendered.rerender(ui('/good.png 256w'));
    let image = ref.current;
    if (!image) throw new Error('Expected new image');
    fireEvent.load(image);
    expect(screen.getByRole('img')).toBe(image);
    expect(screen.queryByText(FALLBACK_TEXT)).toBeNull();

    rendered.rerender(ui('/broken.png 256w'));
    image = ref.current;
    if (!image) throw new Error('Expected retried image');
    fireEvent.error(image);
    expect(image).not.toBeInTheDocument();
    expect(screen.getByText(FALLBACK_TEXT)).toBeInTheDocument();
  });

  it('reports an empty lazy srcSet as an error rather than remaining in loading', () => {
    const { ref, onLoadingStatusChange } = renderAvatar(' , , ');
    expect(ref.current).toBeNull();
    expect(screen.getByText(FALLBACK_TEXT)).toBeInTheDocument();
    expect(onLoadingStatusChange).toHaveBeenCalledWith('error');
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

  it('should render an image whose source is provided only by srcSet', async () => {
    rendered.rerender(
      <Avatar.Root>
        <Avatar.Fallback>{FALLBACK_TEXT}</Avatar.Fallback>
        <Avatar.Image srcSet="/responsive.png 128w" sizes="32px" alt={IMAGE_ALT_TEXT} />
      </Avatar.Root>,
    );
    expect(rendered.queryByText(FALLBACK_TEXT)).toBeInTheDocument();

    const responsiveImage = await rendered.findByRole('img');
    expect(responsiveImage).not.toHaveAttribute('src');
    expect(responsiveImage).toHaveAttribute('srcset', '/responsive.png 128w');
    expect(responsiveImage).toHaveAttribute('sizes', '32px');
    expect(rendered.queryByText(FALLBACK_TEXT)).not.toBeInTheDocument();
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
            cache.add(this.source);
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

class MockImage extends EventTarget {
  _src: string = '';
  _srcset: string = '';

  get srcset() {
    return this._srcset;
  }

  set srcset(srcset: string) {
    this._srcset = srcset;
    if (srcset) {
      this.onSrcChange();
    }
  }

  get source() {
    return this.srcset || this.src;
  }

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
    return !this.source || cache.has(this.source);
  }

  get naturalWidth() {
    return this.complete ? 300 : 0;
  }

  onSrcChange() {
    setTimeout(() => {
      // Mirror real browsers: the image is `complete` (and `naturalWidth` is
      // populated) before the `load` event fires.
      cache.add(this.source);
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

  // jsdom never loads images, so Avatar.Image would stay unmounted without a stand-in.
  class CachedImage extends EventTarget {
    src = '';
    crossOrigin: string | null = null;
    referrerPolicy = '';
    complete = true;
    naturalWidth = 300;
  }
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
