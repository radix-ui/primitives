import * as React from 'react';
import { IS_DEVELOPMENT } from '@radix-ui/utils/is-development';
import { warning } from '@radix-ui/utils/warning';
import { useComposedRefs } from '@radix-ui/react-compose-refs';
import { createContextScope } from '@radix-ui/react-context';
import { useCallbackRef } from '@radix-ui/react-use-callback-ref';
import { useLayoutEffect } from '@radix-ui/react-use-layout-effect';
import { Primitive } from '@radix-ui/react-primitive';

import type { Scope } from '@radix-ui/react-context';

/* -------------------------------------------------------------------------------------------------
 * Avatar
 * -----------------------------------------------------------------------------------------------*/

const AVATAR_NAME = 'Avatar';

type ScopedProps<P> = P & { __scopeAvatar?: Scope | undefined };
const [createAvatarContext, createAvatarScope] = createContextScope(AVATAR_NAME);

const ImageLoadingStatus = {
  Idle: 'idle',
  Loading: 'loading',
  Loaded: 'loaded',
  Error: 'error',
} as const;

type ImageLoadingStatus = (typeof ImageLoadingStatus)[keyof typeof ImageLoadingStatus];

type AvatarContextValue = {
  imageLoadingStatus: ImageLoadingStatus;
  setImageLoadingStatus: React.Dispatch<React.SetStateAction<ImageLoadingStatus>>;
  imageCount: number;
  setImageCount: React.Dispatch<React.SetStateAction<number>>;
};

const STATIC_IMAGE_COUNT_STATE: [number, React.Dispatch<React.SetStateAction<number>>] = [
  0,
  () => void 0,
];

const [AvatarProvider, useAvatarContext] = createAvatarContext<AvatarContextValue>(AVATAR_NAME);

type AvatarElement = React.ComponentRef<typeof Primitive.span>;
type PrimitiveSpanProps = React.ComponentPropsWithoutRef<typeof Primitive.span>;
interface AvatarProps extends PrimitiveSpanProps {}

const Avatar = /* @__PURE__ */ React.forwardRef<AvatarElement, AvatarProps>(
  // blank line to reduce diff noise
  function Avatar(props: ScopedProps<AvatarProps>, forwardedRef) {
    const { __scopeAvatar, ...avatarProps } = props;
    const [imageLoadingStatus, setImageLoadingStatus] = React.useState<ImageLoadingStatus>(
      ImageLoadingStatus.Idle,
    );
    const [imageCount, setImageCount] = useImageCount();

    return (
      <AvatarProvider
        scope={__scopeAvatar}
        imageLoadingStatus={imageLoadingStatus}
        setImageLoadingStatus={setImageLoadingStatus}
        imageCount={imageCount}
        setImageCount={setImageCount}
      >
        <Primitive.span {...avatarProps} ref={forwardedRef} />
      </AvatarProvider>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * AvatarImage
 * -----------------------------------------------------------------------------------------------*/

const IMAGE_NAME = 'AvatarImage';

type AvatarImageElement = React.ComponentRef<typeof Primitive.img>;
type PrimitiveImageProps = React.ComponentPropsWithoutRef<typeof Primitive.img>;
interface AvatarImageCommonProps extends PrimitiveImageProps {
  onLoadingStatusChange?:
    | { bivarianceHack(status: ImageLoadingStatus): void }['bivarianceHack']
    | undefined;
}
interface AvatarImageProps extends AvatarImageCommonProps {
  mode?: 'default' | 'native' | undefined;
  render?: never | undefined;
}
interface AvatarImageCustomModeProps extends AvatarImageCommonProps {
  mode: 'custom';
  render: (args: {
    props: PrimitiveImageProps;
    ref: React.Ref<HTMLImageElement> | undefined;
    context: {
      loadingStatus: ImageLoadingStatus;
      onLoadingStatusChange: (status: ImageLoadingStatus) => void;
    };
  }) => React.ReactNode;
}

type AvatarImageAnyModeProps = AvatarImageProps | AvatarImageCustomModeProps;

/**
 * The order of these signatures matters. The first accepts every mode. The last
 * is the one TypeScript uses to infer `React.ComponentProps<typeof
 * Avatar.Image>`, which needs to stay a plain object type so that wrappers can
 * extend it or use `Omit` on it.
 */
type AvatarImageComponent = React.ForwardRefExoticComponent<
  AvatarImageAnyModeProps & React.RefAttributes<AvatarImageElement>
> &
  React.ForwardRefExoticComponent<AvatarImageProps & React.RefAttributes<AvatarImageElement>>;

const AvatarImage: AvatarImageComponent = /* @__PURE__ */ React.forwardRef<
  AvatarImageElement,
  AvatarImageAnyModeProps
>(
  // blank line to reduce diff noise
  function AvatarImage(props: ScopedProps<AvatarImageAnyModeProps>, forwardedRef) {
    const { mode = 'default', render, ...imageProps } = props;
    switch (mode) {
      case 'default': {
        return <AvatarImageImpl ref={forwardedRef} {...imageProps} />;
      }
      case 'native': {
        return <AvatarImageNative ref={forwardedRef} {...imageProps} />;
      }
      case 'custom': {
        if (render == null) {
          throw new Error('AvatarImage: `render` prop is required when mode is `custom`');
        }

        return <AvatarImageCustom ref={forwardedRef} {...imageProps} render={render} />;
      }
      default: {
        mode satisfies never;
        return <AvatarImageImpl ref={forwardedRef} {...imageProps} />;
      }
    }
  },
);

const AvatarImageImpl = /* @__PURE__ */ React.forwardRef<
  AvatarImageElement,
  Omit<AvatarImageProps, 'mode'>
>(function AvatarImageImpl(props: ScopedProps<Omit<AvatarImageProps, 'mode'>>, forwardedRef) {
  const { __scopeAvatar, src, onLoadingStatusChange, ...imageProps } = props;
  const context = useAvatarContext(IMAGE_NAME, __scopeAvatar);
  useUpdateImageCount(context.setImageCount);

  const [imageLoadingStatus, setImageLoadingStatus] = useImageLoadingStatusState(
    context.setImageLoadingStatus,
    onLoadingStatusChange,
  );
  useImageLoader(src, {
    referrerPolicy: imageProps.referrerPolicy,
    crossOrigin: imageProps.crossOrigin,
    setLoadingStatus: setImageLoadingStatus,
  });

  return imageLoadingStatus === ImageLoadingStatus.Loaded ? (
    <Primitive.img {...imageProps} ref={forwardedRef} src={src} />
  ) : null;
});

const AvatarImageNative = /* @__PURE__ */ React.forwardRef<
  AvatarImageElement,
  Omit<AvatarImageProps, 'mode'>
>(function AvatarImageNative(props: ScopedProps<Omit<AvatarImageProps, 'mode'>>, forwardedRef) {
  const { __scopeAvatar, src, onLoadingStatusChange, ...imageProps } = props;
  const context = useAvatarContext(IMAGE_NAME, __scopeAvatar);
  useUpdateImageCount(context.setImageCount);

  const [imageLoadingStatus, setImageLoadingStatus] = useImageLoadingStatusState(
    context.setImageLoadingStatus,
    onLoadingStatusChange,
  );

  return (
    <Primitive.img
      {...imageProps}
      data-radix-avatar-loading-status={imageLoadingStatus}
      ref={useComposedRefs(
        forwardedRef,
        React.useCallback(
          (node: HTMLImageElement | null) => {
            if (node) {
              // an image without an src has nothing to load
              setImageLoadingStatus(src ? getImageLoadingStatus(node) : ImageLoadingStatus.Idle);
            }
          },
          [setImageLoadingStatus, src],
        ),
      )}
      src={src}
      onError={(event) => {
        imageProps.onError?.(event);
        setImageLoadingStatus(ImageLoadingStatus.Error);
      }}
      onLoad={(event) => {
        imageProps.onLoad?.(event);
        if (!src) {
          // an image without an src will never update its loading status from `error`
          return;
        }

        setImageLoadingStatus(getImageLoadingStatus(event.currentTarget));
      }}
    />
  );
});

const AvatarImageCustom = /* @__PURE__ */ React.forwardRef<
  AvatarImageElement,
  Omit<AvatarImageCustomModeProps, 'mode'>
>(function AvatarImageCustom(
  props: ScopedProps<Omit<AvatarImageCustomModeProps, 'mode'>>,
  forwardedRef,
) {
  const { __scopeAvatar, render, onLoadingStatusChange, ...imageProps } = props;
  const context = useAvatarContext(IMAGE_NAME, __scopeAvatar);
  useUpdateImageCount(context.setImageCount);

  const [imageLoadingStatus, setImageLoadingStatus] = useImageLoadingStatusState(
    context.setImageLoadingStatus,
    onLoadingStatusChange,
  );

  return render({
    context: {
      loadingStatus: imageLoadingStatus,
      onLoadingStatusChange: setImageLoadingStatus,
    },
    props: imageProps,
    ref: forwardedRef,
  });
});

/* -------------------------------------------------------------------------------------------------
 * AvatarFallback
 * -----------------------------------------------------------------------------------------------*/

const FALLBACK_NAME = 'AvatarFallback';

type AvatarFallbackElement = React.ComponentRef<typeof Primitive.span>;
interface AvatarFallbackProps extends PrimitiveSpanProps {
  delayMs?: number | undefined;
}

const AvatarFallback = /* @__PURE__ */ React.forwardRef<AvatarFallbackElement, AvatarFallbackProps>(
  function AvatarFallback(props: ScopedProps<AvatarFallbackProps>, forwardedRef) {
    const { __scopeAvatar, delayMs, ...fallbackProps } = props;
    const context = useAvatarContext(FALLBACK_NAME, __scopeAvatar);
    const [canRender, setCanRender] = React.useState(delayMs === undefined);

    React.useEffect(() => {
      if (delayMs !== undefined) {
        const timerId = window.setTimeout(() => setCanRender(true), delayMs);
        return () => window.clearTimeout(timerId);
      }
    }, [delayMs]);

    return canRender && context.imageLoadingStatus !== ImageLoadingStatus.Loaded ? (
      <Primitive.span {...fallbackProps} ref={forwardedRef} />
    ) : null;
  },
);

/* -----------------------------------------------------------------------------------------------*/

/**
 * The image owns its loading status and only shares it with the root while it is
 * mounted. Without a mounted image the root has nothing to show, so its status is
 * `error`.
 *
 * `<Activity>` cleans up effects but preserves state and DOM when it hides an
 * image. Keeping the status here lets us restore it when the image is shown again,
 * since the preserved `img` element will not dispatch another `load` event.
 */
function useImageLoadingStatusState(
  setRootLoadingStatus: React.Dispatch<React.SetStateAction<ImageLoadingStatus>>,
  onLoadingStatusChange: AvatarImageCommonProps['onLoadingStatusChange'],
) {
  const [loadingStatus, setLoadingStatusState] = React.useState<ImageLoadingStatus>(
    ImageLoadingStatus.Idle,
  );
  const latestLoadingStatusRef = React.useRef<ImageLoadingStatus>(loadingStatus);
  const isMountedRef = React.useRef(false);

  // Update the root together with the image instead of syncing it in an effect, which
  // would need an extra render for every change.
  const setLoadingStatus = React.useCallback(
    (status: ImageLoadingStatus) => {
      if (status === latestLoadingStatusRef.current) {
        return;
      }
      latestLoadingStatusRef.current = status;
      setLoadingStatusState(status);
      if (isMountedRef.current) {
        setRootLoadingStatus(status);
      }
    },
    [setRootLoadingStatus],
  );

  // Only runs when the image is mounted/unmounted or shown/hidden, never in response
  // to a status change.
  useLayoutEffect(() => {
    isMountedRef.current = true;
    setRootLoadingStatus(latestLoadingStatusRef.current);
    return () => {
      isMountedRef.current = false;
      setRootLoadingStatus(ImageLoadingStatus.Error);
    };
  }, [setRootLoadingStatus]);

  const handleLoadingStatusChange = useCallbackRef((status: ImageLoadingStatus) => {
    onLoadingStatusChange?.(status);
  });

  const loadingStatusRef = React.useRef<ImageLoadingStatus>(loadingStatus);

  useLayoutEffect(() => {
    const previousLoadingStatus = loadingStatusRef.current;
    loadingStatusRef.current = loadingStatus;

    if (loadingStatus !== previousLoadingStatus) {
      handleLoadingStatusChange(loadingStatus);
    }
  }, [loadingStatus, handleLoadingStatusChange]);

  return [loadingStatus, setLoadingStatus] as const;
}

function useImageLoader(
  src: string | undefined,
  {
    setLoadingStatus,
    referrerPolicy,
    crossOrigin,
  }: {
    referrerPolicy: React.HTMLAttributeReferrerPolicy | undefined;
    crossOrigin: string | undefined;
    setLoadingStatus: (status: ImageLoadingStatus) => void;
  },
) {
  useLayoutEffect(() => {
    if (!src) {
      setLoadingStatus(ImageLoadingStatus.Error);
      return;
    }

    // oxlint-disable-next-line radix/no-global-dom -- Offscreen image preloader without a mounted DOM node.
    const image = new window.Image();
    const handleLoad = (event: Event) => {
      const image = event.currentTarget as HTMLImageElement;
      setLoadingStatus(getImageLoadingStatus(image));
    };
    const handleError = () => setLoadingStatus(ImageLoadingStatus.Error);
    image.addEventListener('load', handleLoad);
    image.addEventListener('error', handleError);
    if (referrerPolicy) {
      image.referrerPolicy = referrerPolicy;
    }
    image.crossOrigin = crossOrigin ?? null;
    image.src = src;

    setLoadingStatus(getImageLoadingStatus(image));
    return () => {
      image.removeEventListener('load', handleLoad);
      image.removeEventListener('error', handleError);
    };
  }, [src, crossOrigin, referrerPolicy, setLoadingStatus]);
}

function getImageLoadingStatus(image: HTMLImageElement) {
  return image.complete
    ? image.naturalWidth > 0
      ? ImageLoadingStatus.Loaded
      : ImageLoadingStatus.Error
    : ImageLoadingStatus.Loading;
}

// Image count is only used in development to warn about multiple images, which
// is unsupported. Gating behind a development flag to avoid performance
// overhead in production is safe because useState is guaranteed to run
// consistently in the same environment.
// oxlint-disable react-hooks/rules-of-hooks
function useImageCount() {
  let state = STATIC_IMAGE_COUNT_STATE;
  if (IS_DEVELOPMENT) {
    state = React.useState(0);
    const [imageCount] = state;
    const hasWarnedRef = React.useRef(false);
    React.useEffect(() => {
      warning(
        imageCount <= 1 || hasWarnedRef.current,
        'Avatar: Only one `Avatar.Image` component should be rendered per `Avatar.Root`, but multiple were detected. This will lead to unexpected behavior.',
      );
      if (imageCount > 1) {
        hasWarnedRef.current = true;
      }
    }, [imageCount]);
  }

  return state;
}

function useUpdateImageCount(setImageCount: React.Dispatch<React.SetStateAction<number>>) {
  if (IS_DEVELOPMENT) {
    React.useEffect(() => {
      setImageCount((imageCount) => imageCount + 1);
      return () => {
        setImageCount((imageCount) => imageCount - 1);
      };
    }, [setImageCount]);
  }
}
// oxlint-enable react-hooks/rules-of-hooks

export {
  createAvatarScope,
  //
  Avatar,
  AvatarImage,
  AvatarFallback,
  //
  Avatar as Root,
  AvatarImage as Image,
  AvatarFallback as Fallback,
};
export type { AvatarProps, AvatarImageProps, AvatarImageCustomModeProps, AvatarFallbackProps };
