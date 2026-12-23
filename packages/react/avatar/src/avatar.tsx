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
interface AvatarImageProps extends PrimitiveImageProps {
  onLoadingStatusChange?:
    | { bivarianceHack(status: ImageLoadingStatus): void }['bivarianceHack']
    | undefined;
}

const AvatarImage = /* @__PURE__ */ React.forwardRef<AvatarImageElement, AvatarImageProps>(
  function AvatarImage(props: ScopedProps<AvatarImageProps>, forwardedRef) {
    const { __scopeAvatar, src, onLoadingStatusChange, ...imageProps } = props;
    const context = useAvatarContext(IMAGE_NAME, __scopeAvatar);
    useUpdateImageCount(context.setImageCount);

    const { srcSet, sizes, loading, crossOrigin, referrerPolicy } = imageProps;
    // Automatic source sizing needs the layout box of the actual lazy image.
    const useNativeSizing = Boolean(
      srcSet && loading === 'lazy' && /^\s*auto\s*(?:,|$)/i.test(sizes ?? ''),
    );
    const nativeImageRef = React.useRef<AvatarImageElement>(null);
    const composedRefs = useComposedRefs(forwardedRef, nativeImageRef);
    const nativeSourceKey = useNativeSizing
      ? JSON.stringify([src, srcSet, sizes, crossOrigin, referrerPolicy])
      : undefined;
    const [failedNativeSource, setFailedNativeSource] = React.useState<string | undefined>();
    const imageLoadingStatus = useImageLoadingStatus(src, {
      nativeImageRef: useNativeSizing ? nativeImageRef : undefined,
      nativeSourceKey,
      setFailedNativeSource,
      srcSet,
      sizes,
      referrerPolicy,
      crossOrigin,
      loadingStatus: context.imageLoadingStatus,
      setLoadingStatus: context.setImageLoadingStatus,
    });
    const handleLoadingStatusChange = useCallbackRef((status: ImageLoadingStatus) => {
      onLoadingStatusChange?.(status);
    });

    const loadingStatusRef = React.useRef<ImageLoadingStatus>(imageLoadingStatus);

    useLayoutEffect(() => {
      const previousLoadingStatus = loadingStatusRef.current;
      loadingStatusRef.current = imageLoadingStatus;

      if (imageLoadingStatus !== previousLoadingStatus) {
        handleLoadingStatusChange(imageLoadingStatus);
      }
    }, [imageLoadingStatus, handleLoadingStatusChange]);

    if (useNativeSizing) {
      // Once selection fails, remove the image so it cannot occupy the fallback's
      // layout or be exposed by visibility overrides on a slotted child.
      // A changed source key still mounts a new image and retries.
      if (failedNativeSource !== undefined && failedNativeSource === nativeSourceKey) {
        return null;
      }
      const loaded = imageLoadingStatus === ImageLoadingStatus.Loaded;
      return (
        <Primitive.img
          key={nativeSourceKey}
          {...imageProps}
          ref={composedRefs}
          src={src}
          aria-hidden={loaded ? imageProps['aria-hidden'] : true}
          style={loaded ? imageProps.style : { ...imageProps.style, visibility: 'hidden' }}
        />
      );
    }
    return imageLoadingStatus === ImageLoadingStatus.Loaded ? (
      <Primitive.img {...imageProps} ref={forwardedRef} src={src} />
    ) : null;
  },
);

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

function useImageLoadingStatus(
  src: string | undefined,
  {
    nativeImageRef,
    nativeSourceKey,
    setFailedNativeSource,
    srcSet,
    sizes,
    loadingStatus,
    setLoadingStatus,
    referrerPolicy,
    crossOrigin,
  }: {
    nativeImageRef: React.RefObject<AvatarImageElement | null> | undefined;
    nativeSourceKey: string | undefined;
    setFailedNativeSource: React.Dispatch<React.SetStateAction<string | undefined>>;
    srcSet: string | undefined;
    sizes: string | undefined;
    referrerPolicy: React.HTMLAttributeReferrerPolicy | undefined;
    crossOrigin: string | undefined;
    loadingStatus: ImageLoadingStatus;
    setLoadingStatus: React.Dispatch<React.SetStateAction<ImageLoadingStatus>>;
  },
) {
  useLayoutEffect(() => {
    setFailedNativeSource(undefined);
    if (!src && (!srcSet || /^[,\s]*$/.test(srcSet))) {
      setLoadingStatus(ImageLoadingStatus.Error);
      setFailedNativeSource(nativeSourceKey);
      return;
    }

    const image = nativeImageRef ? nativeImageRef.current : new window.Image();
    if (!image) return;
    const handleLoad = (event: Event) => {
      const image = event.currentTarget as HTMLImageElement;
      // For an auto-sized image, naturalWidth can round to zero while its
      // layout box is still constrained by the fallback. The load event
      // already confirms the browser decoded the selected resource.
      setLoadingStatus(nativeImageRef ? ImageLoadingStatus.Loaded : getImageLoadingStatus(image));
    };
    const handleError = () => {
      setLoadingStatus(ImageLoadingStatus.Error);
      setFailedNativeSource(nativeSourceKey);
    };
    image.addEventListener('load', handleLoad);
    image.addEventListener('error', handleError);
    if (!nativeImageRef) {
      if (referrerPolicy) {
        image.referrerPolicy = referrerPolicy;
      }
      image.crossOrigin = crossOrigin ?? null;
      // Assign sizes before srcSet so the detached image uses the same sizing rule.
      if (sizes !== undefined) {
        image.sizes = sizes;
      }
      if (srcSet !== undefined) {
        image.srcset = srcSet;
      }
      if (src) {
        image.src = src;
      }
    }

    const initialStatus = getImageLoadingStatus(image);
    if (nativeImageRef && initialStatus === ImageLoadingStatus.Error) {
      if (image.currentSrc) {
        handleError();
      } else {
        setLoadingStatus(ImageLoadingStatus.Loading);
      }
    } else {
      setLoadingStatus(initialStatus);
    }
    return () => {
      image.removeEventListener('load', handleLoad);
      image.removeEventListener('error', handleError);
      setLoadingStatus(ImageLoadingStatus.Idle);
    };
  }, [
    src,
    srcSet,
    sizes,
    crossOrigin,
    referrerPolicy,
    setLoadingStatus,
    nativeImageRef,
    nativeSourceKey,
    setFailedNativeSource,
  ]);

  return loadingStatus;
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
export type { AvatarProps, AvatarImageProps, AvatarFallbackProps };
