import * as React from 'react';
import { composeEventHandlers } from '@radix-ui/utils/dom';
import { useComposedRefs } from '@radix-ui/react-compose-refs';
import { createContextScope } from '@radix-ui/react-context';
import { useControllableState } from '@radix-ui/react-use-controllable-state';
import { useDirection } from '@radix-ui/react-direction';
import { useLayoutEffect } from '@radix-ui/react-use-layout-effect';
import { useSize, type Size } from '@radix-ui/react-use-size';
import { Primitive } from '@radix-ui/react-primitive';
import { createCollection } from '@radix-ui/react-collection';
import type { Scope } from '@radix-ui/react-context';
import { clamp } from '@radix-ui/utils/math';

const Orientation = {
  Vertical: 'vertical',
  Horizontal: 'horizontal',
} as const;

const Direction = {
  LTR: 'ltr',
  RTL: 'rtl',
} as const;

type Orientation = (typeof Orientation)[keyof typeof Orientation];
type Direction = (typeof Direction)[keyof typeof Direction];
type ThumbAlignment = 'edge' | 'edge-proportional' | 'center';

const PAGE_KEYS = ['PageUp', 'PageDown'];
const ARROW_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

type SlideDirection = 'from-left' | 'from-right' | 'from-bottom' | 'from-top';
const BACK_KEYS: Record<SlideDirection, string[]> = {
  'from-left': ['Home', 'PageDown', 'ArrowDown', 'ArrowLeft'],
  'from-right': ['Home', 'PageDown', 'ArrowDown', 'ArrowRight'],
  'from-bottom': ['Home', 'PageDown', 'ArrowDown', 'ArrowLeft'],
  'from-top': ['Home', 'PageDown', 'ArrowUp', 'ArrowLeft'],
};

declare global {
  interface FocusOptions {
    /**
     * A boolean value that should be set to `true` to force, or `false` to prevent
     * visible indication that the element is focused. If the property is not
     * specified, a browser will provide visible indication if it determines
     * that this would improve accessibility for users.
     *
     * @see
     * https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/focus#focusvisible
     */
    focusVisible?: boolean | undefined;
  }
}

/* -------------------------------------------------------------------------------------------------
 * Slider
 * -----------------------------------------------------------------------------------------------*/

const SLIDER_NAME = 'Slider';

const [Collection, useCollection, createCollectionScope] =
  createCollection<HTMLSpanElement>(SLIDER_NAME);

type ScopedProps<P> = P & { __scopeSlider?: Scope | undefined };
const [createSliderContext, createSliderScope] = createContextScope(SLIDER_NAME, [
  createCollectionScope,
]);

interface SliderContextValue {
  name: string | undefined;
  disabled: boolean | undefined;
  min: number;
  max: number;
  values: number[];
  valueIndexToChangeRef: React.MutableRefObject<number>;
  thumbs: Set<HTMLSpanElement>;
  orientation: SliderProps['orientation'];
  thumbAlignment: ThumbAlignment;
  thumbSizes: (Size | undefined)[];
  onThumbSizeChange(index: number, size: Size | undefined): void;
  form: string | undefined;
  userRequestedValues: number[] | null;
}

const [SliderProvider, useSliderContext] = createSliderContext<SliderContextValue>(SLIDER_NAME);

interface SliderProps extends Omit<
  SliderHorizontalProps | SliderVerticalProps,
  keyof SliderOrientationPrivateProps | 'defaultValue'
> {
  name?: string | undefined;
  disabled?: boolean | undefined;
  orientation?: Orientation | undefined;
  dir?: Direction | undefined;
  min?: number | undefined;
  max?: number | undefined;
  step?: number | undefined;
  minStepsBetweenThumbs?: number | undefined;
  /**
   * When `true`, thumbs keep their relative order and won't cross over one
   * another while dragging. Each thumb is constrained to the values of its
   * neighbors instead of swapping positions when dragged past them.
   *
   * @defaultValue false
   */
  preserveThumbOrder?: boolean | undefined;
  value?: number[] | undefined;
  defaultValue?: number[] | undefined;
  onValueChange?: { bivarianceHack(value: number[]): void }['bivarianceHack'] | undefined;
  onValueCommit?: { bivarianceHack(value: number[]): void }['bivarianceHack'] | undefined;
  inverted?: boolean | undefined;
  /**
   * How thumbs are positioned at the slider's edges and how they follow the
   * pointer while dragging.
   *
   * - `'edge-proportional'`: Thumbs stop at the slider's edges, staying within
   *   its bounds. The value is proportional to the pointer's position along the
   *   whole slider, so pressing 25% of the way along always sets 25% of the
   *   range, regardless of thumb size or where a thumb was grabbed. To stay
   *   within bounds, a dragged thumb moves slightly less than the pointer.
   * - `'edge'`: Thumbs stop at the slider's edges, staying within its bounds.
   *   Pressing the track moves a thumb's center to the pointer, and a dragged
   *   thumb keeps the point where it was grabbed under the pointer.
   * - `'center'`: Thumbs are centered on the slider's edges at the minimum and
   *   maximum values, extending past them.
   *
   * @defaultValue 'edge-proportional'
   */
  thumbAlignment?: ThumbAlignment | undefined;
  form?: string | undefined;
}

const Slider = /* @__PURE__ */ React.forwardRef<HTMLSpanElement, SliderProps>(
  // blank line to reduce diff noise
  function Slider(props: ScopedProps<SliderProps>, forwardedRef) {
    const {
      name,
      min = 0,
      max = 100,
      step = 1,
      orientation = Orientation.Horizontal,
      disabled = false,
      minStepsBetweenThumbs = 0,
      preserveThumbOrder = false,
      defaultValue = [min],
      value,
      onValueChange = () => {},
      onValueCommit = () => {},
      inverted = false,
      thumbAlignment = 'edge-proportional',
      form,
      ...sliderProps
    } = props;
    const thumbRefs = React.useRef<SliderContextValue['thumbs']>(new Set());
    const valueIndexToChangeRef = React.useRef<number>(0);
    const isKeyboardInteractionRef = React.useRef(false);

    // The values requested by the latest user interaction, used by the bubble
    // input to tell user-driven value changes apart from programmatic ones.
    const [userRequestedValues, setUserRequestedValues] = React.useState<number[] | null>(null);
    // The size of each `edge` thumb by index, so that the range can end at
    // their centers.
    const [thumbSizes, setThumbSizes] = React.useState<(Size | undefined)[]>([]);
    const handleThumbSizeChange = React.useCallback((index: number, size: Size | undefined) => {
      setThumbSizes((prevThumbSizes) => {
        const prevSize = prevThumbSizes[index];
        if (prevSize?.width === size?.width && prevSize?.height === size?.height) {
          return prevThumbSizes;
        }
        const nextThumbSizes = [...prevThumbSizes];
        nextThumbSizes[index] = size;
        return nextThumbSizes;
      });
    }, []);

    const isHorizontal = orientation === Orientation.Horizontal;
    const SliderOrientation = isHorizontal ? SliderHorizontal : SliderVertical;
    const [control, setControl] = React.useState<HTMLSpanElement | null>(null);
    const composedRefs = useComposedRefs(forwardedRef, setControl);

    const [values = [], setValues] = useControllableState({
      prop: value,
      defaultProp: defaultValue,
      onChange: (value) => {
        const thumbs = [...thumbRefs.current];
        thumbs[valueIndexToChangeRef.current]?.focus({
          preventScroll: true,
          focusVisible: isKeyboardInteractionRef.current,
        });
        isKeyboardInteractionRef.current = false;
        onValueChange(value);
      },
    });
    const valuesBeforeSlideStartRef = React.useRef(values);

    const initialValuesRef = React.useRef(values);
    React.useEffect(() => {
      const associatedForm = form
        ? control?.ownerDocument.getElementById(form)
        : control?.closest('form');
      if (associatedForm instanceof HTMLFormElement) {
        const reset = () => setValues(initialValuesRef.current);
        associatedForm.addEventListener('reset', reset);
        return () => associatedForm.removeEventListener('reset', reset);
      }
    }, [control, form, setValues]);

    function handleSlideStart(value: number, thumbIndex: number) {
      updateValues(value, thumbIndex);
    }

    function handleSlideMove(value: number) {
      updateValues(value, valueIndexToChangeRef.current);
    }

    function handleSlideEnd() {
      const hasChanged = String(values) !== String(valuesBeforeSlideStartRef.current);
      if (hasChanged) onValueCommit(values);
    }

    function updateValues(value: number, atIndex: number, { commit } = { commit: false }) {
      const decimalCount = Math.max(getDecimalCount(min), getDecimalCount(step));
      const snapToStep = roundValue(Math.round((value - min) / step) * step + min, decimalCount);
      const nextValue = clamp(snapToStep, [min, max]);
      const minStepsDistance = multiplyValues(minStepsBetweenThumbs, step);

      function getNextValues(prevValues: number[]) {
        const prev = prevValues[atIndex - 1];
        const next = prevValues[atIndex + 1];

        // When thumb order is preserved, constrain the thumb to its neighbors
        // so it stops at their boundaries (respecting `minStepsBetweenThumbs`)
        // rather than crossing over and being reordered.
        const constrainedValue = preserveThumbOrder
          ? clamp(nextValue, [
              prev === undefined ? min : addValues(prev, minStepsDistance),
              next === undefined ? max : addValues(next, -minStepsDistance),
            ])
          : nextValue;

        const nextValues = getNextSortedValues(prevValues, constrainedValue, atIndex);
        if (!hasMinStepsBetweenValues(nextValues, minStepsDistance)) {
          return null;
        }
        return {
          nextValues,
          changedIndex: preserveThumbOrder
            ? atIndex
            : clamp(atIndex, [
                nextValues.indexOf(constrainedValue),
                nextValues.lastIndexOf(constrainedValue),
              ]),
          hasChanged: String(nextValues) !== String(prevValues),
        };
      }

      // Only record interactions that change the value so that pointer moves
      // within a single step don't re-render the slider.
      const requested = getNextValues(values);
      if (requested?.hasChanged) {
        setUserRequestedValues(requested.nextValues);
        // Updaters can run during render, so `onValueCommit` is called here
        // rather than in `setValues`. Only keyboard interactions commit, and
        // their render-time `values` are always current.
        if (commit) {
          onValueCommit(requested.nextValues);
        }
      }

      setValues((prevValues = []) => {
        const next = getNextValues(prevValues);
        if (!next) {
          return prevValues;
        }
        valueIndexToChangeRef.current = next.changedIndex;
        return next.hasChanged ? next.nextValues : prevValues;
      });
    }

    return (
      <SliderProvider
        scope={props.__scopeSlider}
        name={name}
        disabled={disabled}
        min={min}
        max={max}
        valueIndexToChangeRef={valueIndexToChangeRef}
        thumbs={thumbRefs.current}
        values={values}
        orientation={orientation}
        thumbAlignment={thumbAlignment}
        thumbSizes={thumbSizes}
        onThumbSizeChange={handleThumbSizeChange}
        form={form}
        userRequestedValues={userRequestedValues}
      >
        <Collection.Provider scope={props.__scopeSlider}>
          <Collection.Slot scope={props.__scopeSlider}>
            <SliderOrientation
              aria-disabled={disabled || undefined}
              data-disabled={disabled ? '' : undefined}
              {...sliderProps}
              ref={composedRefs}
              onPointerDown={composeEventHandlers(sliderProps.onPointerDown, () => {
                if (!disabled) {
                  valuesBeforeSlideStartRef.current = values;
                  isKeyboardInteractionRef.current = false;
                }
              })}
              min={min}
              max={max}
              inverted={inverted}
              thumbAlignment={thumbAlignment}
              onSlideStart={disabled ? undefined : handleSlideStart}
              onSlideMove={disabled ? undefined : handleSlideMove}
              onSlideEnd={disabled ? undefined : handleSlideEnd}
              onHomeKeyDown={() => {
                if (!disabled) {
                  isKeyboardInteractionRef.current = true;
                  updateValues(min, valueIndexToChangeRef.current, { commit: true });
                }
              }}
              onEndKeyDown={() => {
                if (!disabled) {
                  isKeyboardInteractionRef.current = true;
                  updateValues(max, valueIndexToChangeRef.current, { commit: true });
                }
              }}
              onStepKeyDown={({ event, direction: stepDirection }) => {
                if (!disabled) {
                  isKeyboardInteractionRef.current = true;
                  const isPageKey = PAGE_KEYS.includes(event.key);
                  const isSkipKey = isPageKey || (event.shiftKey && ARROW_KEYS.includes(event.key));
                  const multiplier = isSkipKey ? 10 : 1;
                  const atIndex = valueIndexToChangeRef.current;
                  const value = values[atIndex]!;
                  const nextValue = getNextStepValue(value, {
                    min,
                    step,
                    direction: stepDirection,
                    multiplier,
                  });
                  updateValues(nextValue, atIndex, { commit: true });
                }
              }}
            />
          </Collection.Slot>
        </Collection.Provider>
      </SliderProvider>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * SliderHorizontal
 * -----------------------------------------------------------------------------------------------*/

type Side = 'top' | 'right' | 'bottom' | 'left';

const [SliderOrientationProvider, useSliderOrientationContext] = createSliderContext<{
  startEdge: Side;
  endEdge: Side;
  size: keyof Size;
  direction: number;
}>(SLIDER_NAME, {
  startEdge: 'left',
  endEdge: 'right',
  size: 'width',
  direction: 1,
});

type SliderOrientationPrivateProps = {
  min: number;
  max: number;
  inverted: boolean;
  thumbAlignment: ThumbAlignment;
  onSlideStart?:
    | { bivarianceHack(value: number, thumbIndex: number): void }['bivarianceHack']
    | undefined;
  onSlideMove?: { bivarianceHack(value: number): void }['bivarianceHack'] | undefined;
  onSlideEnd?: (() => void) | undefined;
  onHomeKeyDown(event: React.KeyboardEvent): void;
  onEndKeyDown(event: React.KeyboardEvent): void;
  onStepKeyDown(step: { event: React.KeyboardEvent; direction: number }): void;
};
interface SliderOrientationProps
  extends Omit<SliderImplProps, keyof SliderImplPrivateProps>, SliderOrientationPrivateProps {}

interface SlideBounds {
  /** The client position of the slider edge at the minimum value */
  startPosition: number;
  /** The client position of the slider edge at the maximum value */
  endPosition: number;
}

type SliderHorizontalElement = SliderImplElement;
interface SliderHorizontalProps extends SliderOrientationProps {
  dir?: Direction | undefined;
}

const SliderHorizontal = /* @__PURE__ */ React.forwardRef<
  SliderHorizontalElement,
  SliderHorizontalProps
>(
  // blank line to reduce diff noise
  function SliderHorizontal(props: ScopedProps<SliderHorizontalProps>, forwardedRef) {
    const {
      min,
      max,
      dir,
      inverted,
      thumbAlignment,
      onSlideStart,
      onSlideMove,
      onSlideEnd,
      onStepKeyDown,
      ...sliderProps
    } = props;
    const context = useSliderContext(SLIDER_NAME, props.__scopeSlider);
    const getItems = useCollection(props.__scopeSlider);
    const [slider, setSlider] = React.useState<SliderImplElement | null>(null);
    const composedRefs = useComposedRefs(forwardedRef, setSlider);
    const slideBoundsRef = React.useRef<SlideBounds>(undefined);
    const draggedThumbRef = React.useRef<HTMLSpanElement | null>(null);
    const grabOffsetRef = React.useRef(0);
    const direction = useDirection(dir);
    const isDirectionLTR = direction === Direction.LTR;
    const isSlidingFromLeft = (isDirectionLTR && !inverted) || (!isDirectionLTR && inverted);

    function getSlideBounds() {
      if (!slideBoundsRef.current) {
        const rect = slider!.getBoundingClientRect();
        const left = rect.left;
        const right = rect.left + rect.width;
        slideBoundsRef.current = {
          startPosition: isSlidingFromLeft ? left : right,
          endPosition: isSlidingFromLeft ? right : left,
        };
      }
      return slideBoundsRef.current;
    }

    /**
     * Thumb sizes are read on every call rather than cached for the slide, as
     * they can change mid-slide (e.g. through `:active` or `:focus` styles).
     */
    function getValueFromPointer(pointerPosition: number, thumb: HTMLSpanElement | null) {
      const thumbSize = thumb?.offsetWidth ?? 0;
      const thumbTravel = getThumbTravel(getSlideBounds(), thumbSize, thumbAlignment);
      const thumbCenter = pointerPosition - grabOffsetRef.current;
      return linearScale(thumbTravel.pointer, [min, max])(thumbCenter);
    }

    return (
      <SliderOrientationProvider
        scope={props.__scopeSlider}
        startEdge={isSlidingFromLeft ? 'left' : 'right'}
        endEdge={isSlidingFromLeft ? 'right' : 'left'}
        direction={isSlidingFromLeft ? 1 : -1}
        size="width"
      >
        <SliderImpl
          dir={direction}
          data-orientation="horizontal"
          {...sliderProps}
          ref={composedRefs}
          style={{
            ...sliderProps.style,
            '--radix-slider-thumb-transform':
              !isSlidingFromLeft && thumbAlignment === 'center'
                ? 'translateX(50%)'
                : 'translateX(-50%)',
          }}
          onPointerDown={composeEventHandlers(sliderProps.onPointerDown, (event) => {
            const thumb = getThumbContainingTarget(context.thumbs, event.target);
            // Pressing a thumb focuses it rather than calling `onSlideStart`.
            if (thumb) {
              const thumbIndex = getItems().findIndex((item) => item.ref.current === thumb);
              draggedThumbRef.current = thumb;
              grabOffsetRef.current = getGrabOffset(event.clientX, context.values[thumbIndex], {
                slideBounds: getSlideBounds(),
                thumbSize: thumb.offsetWidth,
                min,
                max,
                thumbAlignment,
              });
            }
          })}
          onSlideStart={(event) => {
            const thumbs = getItems().map((item) => item.ref.current);
            const thumbIndex = getClosestThumbIndex(event.clientX, context.values, {
              slideBounds: getSlideBounds(),
              thumbSizes: thumbs.map((thumb) => thumb?.offsetWidth ?? 0),
              min,
              max,
              thumbAlignment,
            });
            draggedThumbRef.current = thumbs[thumbIndex] ?? null;
            grabOffsetRef.current = 0;
            const value = getValueFromPointer(event.clientX, draggedThumbRef.current);
            onSlideStart?.(value, thumbIndex);
          }}
          onSlideMove={(event) => {
            // The thumb that was grabbed keeps setting the scale, even once it
            // passes another thumb and the sorted value moves to that thumb.
            // Switching to a differently sized thumb would make the value jump.
            const value = getValueFromPointer(event.clientX, draggedThumbRef.current);
            onSlideMove?.(value);
          }}
          onSlideEnd={() => {
            slideBoundsRef.current = undefined;
            draggedThumbRef.current = null;
            grabOffsetRef.current = 0;
            onSlideEnd?.();
          }}
          onStepKeyDown={(event) => {
            const slideDirection = isSlidingFromLeft ? 'from-left' : 'from-right';
            const isBackKey = BACK_KEYS[slideDirection].includes(event.key);
            onStepKeyDown?.({ event, direction: isBackKey ? -1 : 1 });
          }}
        />
      </SliderOrientationProvider>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * SliderVertical
 * -----------------------------------------------------------------------------------------------*/

type SliderVerticalElement = SliderImplElement;
interface SliderVerticalProps extends SliderOrientationProps {}

const SliderVertical = /* @__PURE__ */ React.forwardRef<SliderVerticalElement, SliderVerticalProps>(
  function SliderVertical(props: ScopedProps<SliderVerticalProps>, forwardedRef) {
    const {
      min,
      max,
      inverted,
      thumbAlignment,
      onSlideStart,
      onSlideMove,
      onSlideEnd,
      onStepKeyDown,
      ...sliderProps
    } = props;
    const context = useSliderContext(SLIDER_NAME, props.__scopeSlider);
    const getItems = useCollection(props.__scopeSlider);
    const sliderRef = React.useRef<SliderImplElement>(null);
    const ref = useComposedRefs(forwardedRef, sliderRef);
    const slideBoundsRef = React.useRef<SlideBounds>(undefined);
    const draggedThumbRef = React.useRef<HTMLSpanElement | null>(null);
    const grabOffsetRef = React.useRef(0);
    const isSlidingFromBottom = !inverted;

    function getSlideBounds() {
      if (!slideBoundsRef.current) {
        const rect = sliderRef.current!.getBoundingClientRect();
        const top = rect.top;
        const bottom = rect.top + rect.height;
        slideBoundsRef.current = {
          startPosition: isSlidingFromBottom ? bottom : top,
          endPosition: isSlidingFromBottom ? top : bottom,
        };
      }
      return slideBoundsRef.current;
    }

    /**
     * Thumb sizes are read on every call rather than cached for the slide, as
     * they can change mid-slide (e.g. through `:active` or `:focus` styles).
     */
    function getValueFromPointer(pointerPosition: number, thumb: HTMLSpanElement | null) {
      const thumbSize = thumb?.offsetHeight ?? 0;
      const thumbTravel = getThumbTravel(getSlideBounds(), thumbSize, thumbAlignment);
      const thumbCenter = pointerPosition - grabOffsetRef.current;
      return linearScale(thumbTravel.pointer, [min, max])(thumbCenter);
    }

    return (
      <SliderOrientationProvider
        scope={props.__scopeSlider}
        startEdge={isSlidingFromBottom ? 'bottom' : 'top'}
        endEdge={isSlidingFromBottom ? 'top' : 'bottom'}
        size="height"
        direction={isSlidingFromBottom ? 1 : -1}
      >
        <SliderImpl
          data-orientation="vertical"
          {...sliderProps}
          ref={ref}
          style={{
            ...sliderProps.style,
            '--radix-slider-thumb-transform':
              !isSlidingFromBottom && thumbAlignment === 'center'
                ? 'translateY(-50%)'
                : 'translateY(50%)',
          }}
          onPointerDown={composeEventHandlers(sliderProps.onPointerDown, (event) => {
            const thumb = getThumbContainingTarget(context.thumbs, event.target);
            // Pressing a thumb focuses it rather than calling `onSlideStart`.
            if (thumb) {
              const thumbIndex = getItems().findIndex((item) => item.ref.current === thumb);
              draggedThumbRef.current = thumb;
              grabOffsetRef.current = getGrabOffset(event.clientY, context.values[thumbIndex], {
                slideBounds: getSlideBounds(),
                thumbSize: thumb.offsetHeight,
                min,
                max,
                thumbAlignment,
              });
            }
          })}
          onSlideStart={(event) => {
            const thumbs = getItems().map((item) => item.ref.current);
            const thumbIndex = getClosestThumbIndex(event.clientY, context.values, {
              slideBounds: getSlideBounds(),
              thumbSizes: thumbs.map((thumb) => thumb?.offsetHeight ?? 0),
              min,
              max,
              thumbAlignment,
            });
            draggedThumbRef.current = thumbs[thumbIndex] ?? null;
            grabOffsetRef.current = 0;
            const value = getValueFromPointer(event.clientY, draggedThumbRef.current);
            onSlideStart?.(value, thumbIndex);
          }}
          onSlideMove={(event) => {
            // The thumb that was grabbed keeps setting the scale, even once it
            // passes another thumb and the sorted value moves to that thumb.
            // Switching to a differently sized thumb would make the value jump.
            const value = getValueFromPointer(event.clientY, draggedThumbRef.current);
            onSlideMove?.(value);
          }}
          onSlideEnd={() => {
            slideBoundsRef.current = undefined;
            draggedThumbRef.current = null;
            grabOffsetRef.current = 0;
            onSlideEnd?.();
          }}
          onStepKeyDown={(event) => {
            const slideDirection = isSlidingFromBottom ? 'from-bottom' : 'from-top';
            const isBackKey = BACK_KEYS[slideDirection].includes(event.key);
            onStepKeyDown?.({ event, direction: isBackKey ? -1 : 1 });
          }}
        />
      </SliderOrientationProvider>
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * SliderImpl
 * -----------------------------------------------------------------------------------------------*/

type SliderImplElement = React.ComponentRef<typeof Primitive.span>;
type PrimitiveSpanProps = React.ComponentPropsWithoutRef<typeof Primitive.span>;
type SliderImplPrivateProps = {
  onSlideStart(event: React.PointerEvent): void;
  onSlideMove(event: React.PointerEvent): void;
  onSlideEnd(event: React.PointerEvent): void;
  onHomeKeyDown(event: React.KeyboardEvent): void;
  onEndKeyDown(event: React.KeyboardEvent): void;
  onStepKeyDown(event: React.KeyboardEvent): void;
};
interface SliderImplProps extends PrimitiveSpanProps, SliderImplPrivateProps {}

const SliderImpl = /* @__PURE__ */ React.forwardRef<SliderImplElement, SliderImplProps>(
  function SliderImpl(props: ScopedProps<SliderImplProps>, forwardedRef) {
    const {
      __scopeSlider,
      onSlideStart,
      onSlideMove,
      onSlideEnd,
      onHomeKeyDown,
      onEndKeyDown,
      onStepKeyDown,
      ...sliderProps
    } = props;
    const context = useSliderContext(SLIDER_NAME, __scopeSlider);
    const isDragging = React.useRef(false);

    return (
      <Primitive.span
        {...sliderProps}
        ref={forwardedRef}
        onKeyDown={composeEventHandlers(props.onKeyDown, (event) => {
          if (event.key === 'Home') {
            onHomeKeyDown(event);
            // Prevent scrolling to page start
            event.preventDefault();
          } else if (event.key === 'End') {
            onEndKeyDown(event);
            // Prevent scrolling to page end
            event.preventDefault();
          } else if (PAGE_KEYS.concat(ARROW_KEYS).includes(event.key)) {
            onStepKeyDown(event);
            // Prevent scrolling for directional key presses
            event.preventDefault();
          }
        })}
        onPointerDown={composeEventHandlers(props.onPointerDown, (event) => {
          const target = event.target as HTMLElement;
          target.setPointerCapture(event.pointerId);
          isDragging.current = true;
          // Prevent browser focus behaviour because we focus a thumb manually when values change.
          event.preventDefault();
          // Touch devices have a delay before focusing so won't focus if touch immediately moves
          // away from target (sliding). We want thumb to focus regardless.
          const thumb = getThumbContainingTarget(context.thumbs, target);
          if (thumb) {
            // Pointer interaction, so avoid showing the focus ring (`:focus-visible`).
            thumb.focus({ preventScroll: true, focusVisible: false });
          } else {
            onSlideStart(event);
          }
        })}
        onPointerMove={composeEventHandlers(props.onPointerMove, (event) => {
          const target = event.target as HTMLElement;
          if (target.hasPointerCapture(event.pointerId)) onSlideMove(event);
        })}
        onPointerUp={composeEventHandlers(props.onPointerUp, (event) => {
          const target = event.target as HTMLElement;
          if (target.hasPointerCapture(event.pointerId)) {
            target.releasePointerCapture(event.pointerId);
            onSlideEnd(event);
            isDragging.current = false;
          }
        })}
        onLostPointerCapture={composeEventHandlers(props.onLostPointerCapture, (event) => {
          if (isDragging.current) {
            onSlideEnd(event);
          }
          isDragging.current = false;
        })}
      />
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * SliderTrack
 * -----------------------------------------------------------------------------------------------*/

const TRACK_NAME = 'SliderTrack';

interface SliderTrackProps extends PrimitiveSpanProps {}

const SliderTrack = /* @__PURE__ */ React.forwardRef<HTMLSpanElement, SliderTrackProps>(
  function SliderTrack(props: ScopedProps<SliderTrackProps>, forwardedRef) {
    const { __scopeSlider, ...trackProps } = props;
    const context = useSliderContext(TRACK_NAME, __scopeSlider);
    return (
      <Primitive.span
        data-disabled={context.disabled ? '' : undefined}
        data-orientation={context.orientation}
        {...trackProps}
        ref={forwardedRef}
      />
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * SliderRange
 * -----------------------------------------------------------------------------------------------*/

const RANGE_NAME = 'SliderRange';

interface SliderRangeProps extends PrimitiveSpanProps {
  /**
   * The value the range fills from when the slider has a single thumb, such as
   * `0` for a slider from `-100` to `100`. Ignored when there are multiple thumbs.
   *
   * @defaultValue min
   */
  origin?: number | undefined;
}

const SliderRange = /* @__PURE__ */ React.forwardRef<HTMLSpanElement, SliderRangeProps>(
  function SliderRange(props: ScopedProps<SliderRangeProps>, forwardedRef) {
    const { __scopeSlider, origin, ...rangeProps } = props;
    const context = useSliderContext(RANGE_NAME, __scopeSlider);
    const orientation = useSliderOrientationContext(RANGE_NAME, __scopeSlider);
    const ref = React.useRef<HTMLSpanElement>(null);
    const composedRefs = useComposedRefs(forwardedRef, ref);
    const valuesCount = context.values.length;
    const ends = context.values.map((value, index) => {
      const percent = convertValueToPercentage(value, context.min, context.max);
      const thumbSize = context.thumbSizes[index]?.[orientation.size];
      // `edge` thumbs are drawn away from their percentage to stay within the
      // slider, so the range ends at their centers instead.
      const offset =
        context.thumbAlignment === 'edge' && thumbSize
          ? getThumbCenterOffset(thumbSize, percent)
          : 0;
      return { percent, offset };
    });
    // With a single thumb, the range fills from `origin` to the thumb.
    if (valuesCount < 2) {
      ends.push({
        percent: convertValueToPercentage(origin ?? context.min, context.min, context.max),
        offset: 0,
      });
    }

    return (
      <Primitive.span
        data-orientation={context.orientation}
        data-disabled={context.disabled ? '' : undefined}
        {...rangeProps}
        ref={composedRefs}
        style={{
          ...props.style,
          [orientation.startEdge]: getRangeStartEdgePosition(ends),
          [orientation.endEdge]: getRangeEndEdgePosition(ends),
        }}
      />
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * SliderThumb
 * -----------------------------------------------------------------------------------------------*/

const THUMB_NAME = 'SliderThumb';

type SliderThumbContextValue = {
  value: number | undefined;
  name: string | undefined;
  form: string | undefined;
  isFormControl: boolean;
  index: number;
  thumb: HTMLSpanElement | null;
  onThumbChange(thumb: HTMLSpanElement | null): void;
  percent: number;
  size: Size | undefined;
};

const [SliderThumbContextProvider, useSliderThumbContext] =
  createSliderContext<SliderThumbContextValue>(THUMB_NAME);

/* -------------------------------------------------------------------------------------------------
 * SliderThumbProvider
 * -----------------------------------------------------------------------------------------------*/

const THUMB_PROVIDER_NAME = 'SliderThumbProvider';

interface SliderThumbProviderProps {
  name?: string | undefined;
  children?: React.ReactNode | undefined;
}

function SliderThumbProvider(props: ScopedProps<SliderThumbProviderProps>) {
  const {
    __scopeSlider,
    name,
    children,
    // @ts-expect-error internal render prop
    internal_do_not_use_render,
  } = props;
  const context = useSliderContext(THUMB_PROVIDER_NAME, __scopeSlider);
  const getItems = useCollection(__scopeSlider);
  const [thumb, setThumb] = React.useState<HTMLSpanElement | null>(null);
  const index = React.useMemo(
    () => (thumb ? getItems().findIndex((item) => item.ref.current === thumb) : -1),
    [getItems, thumb],
  );
  const size = useSize(thumb);
  // We set this to true by default so that events bubble to forms without JS (SSR)
  const isFormControl = thumb ? !!context.form || !!thumb.closest('form') : true;
  // We cast because index could be `-1` which would return undefined
  const value = context.values[index] as number | undefined;
  const resolvedName =
    name ?? (context.name ? context.name + (context.values.length > 1 ? '[]' : '') : undefined);
  const percent =
    value === undefined ? 0 : convertValueToPercentage(value, context.min, context.max);

  React.useEffect(() => {
    if (thumb) {
      context.thumbs.add(thumb);
      return () => {
        context.thumbs.delete(thumb);
      };
    }
  }, [thumb, context.thumbs]);

  const { thumbAlignment, onThumbSizeChange } = context;
  useLayoutEffect(() => {
    if (index !== -1 && thumbAlignment === 'edge') {
      onThumbSizeChange(index, size);
      return () => {
        onThumbSizeChange(index, undefined);
      };
    }
  }, [index, size, thumbAlignment, onThumbSizeChange]);

  const thumbContext: SliderThumbContextValue = {
    value,
    name: resolvedName,
    form: context.form,
    isFormControl,
    index,
    thumb,
    onThumbChange: setThumb,
    percent,
    size,
  };

  return (
    <SliderThumbContextProvider scope={__scopeSlider} {...thumbContext}>
      {isFunction(internal_do_not_use_render) ? internal_do_not_use_render(thumbContext) : children}
    </SliderThumbContextProvider>
  );
}

/* -------------------------------------------------------------------------------------------------
 * SliderThumbTrigger
 * -----------------------------------------------------------------------------------------------*/

const THUMB_TRIGGER_NAME = 'SliderThumbTrigger';

interface SliderThumbTriggerProps extends PrimitiveSpanProps {}

const SliderThumbTrigger = /* @__PURE__ */ React.forwardRef<
  HTMLSpanElement,
  SliderThumbTriggerProps
>(
  // blank line to reduce diff noise
  function SliderThumbTrigger(props: ScopedProps<SliderThumbTriggerProps>, forwardedRef) {
    const { __scopeSlider, ...thumbProps } = props;
    const context = useSliderContext(THUMB_TRIGGER_NAME, __scopeSlider);
    const orientation = useSliderOrientationContext(THUMB_TRIGGER_NAME, __scopeSlider);
    const { index, value, percent, size, onThumbChange } = useSliderThumbContext(
      THUMB_TRIGGER_NAME,
      __scopeSlider,
    );
    const composedRefs = useComposedRefs(forwardedRef, onThumbChange);
    const label = getLabel(index, context.values.length);
    const orientationSize = size?.[orientation.size];
    const thumbInBoundsOffset =
      orientationSize && context.thumbAlignment !== 'center'
        ? getThumbInBoundsOffset(orientationSize, percent, orientation.direction)
        : 0;

    return (
      <span
        style={{
          transform: 'var(--radix-slider-thumb-transform)',
          position: 'absolute',
          [orientation.startEdge]: `calc(${percent}% + ${thumbInBoundsOffset}px)`,
        }}
      >
        <Collection.ItemSlot scope={__scopeSlider}>
          <Primitive.span
            role="slider"
            aria-label={props['aria-label'] || label}
            aria-valuemin={context.min}
            aria-valuenow={value}
            aria-valuemax={context.max}
            aria-orientation={context.orientation}
            data-orientation={context.orientation}
            data-disabled={context.disabled ? '' : undefined}
            tabIndex={context.disabled ? undefined : 0}
            {...thumbProps}
            ref={composedRefs}
            /**
             * There will be no value on initial render while we work out the index so we hide thumbs
             * without a value, otherwise SSR will render them in the wrong position before they
             * snap into the correct position during hydration which would be visually jarring for
             * slower connections.
             */
            style={value === undefined ? { display: 'none' } : props.style}
            onFocus={composeEventHandlers(props.onFocus, () => {
              context.valueIndexToChangeRef.current = index;
            })}
          />
        </Collection.ItemSlot>
      </span>
    );
  },
);

/* -----------------------------------------------------------------------------------------------*/

interface SliderThumbProps extends SliderThumbTriggerProps {
  name?: string | undefined;
}

const SliderThumb = /* @__PURE__ */ React.forwardRef<HTMLSpanElement, SliderThumbProps>(
  function SliderThumb(props: ScopedProps<SliderThumbProps>, forwardedRef) {
    const { __scopeSlider, name, ...thumbProps } = props;
    return (
      <SliderThumbProvider
        __scopeSlider={__scopeSlider}
        name={name}
        // @ts-expect-error internal render prop
        internal_do_not_use_render={({ index, isFormControl }: SliderThumbContextValue) => (
          <>
            <SliderThumbTrigger
              {...thumbProps}
              ref={forwardedRef}
              // @ts-expect-error
              __scopeSlider={__scopeSlider}
            />
            {isFormControl ? (
              <SliderBubbleInput
                key={index}
                // @ts-expect-error
                __scopeSlider={__scopeSlider}
              />
            ) : null}
          </>
        )}
      />
    );
  },
);

/* -------------------------------------------------------------------------------------------------
 * SliderBubbleInput
 * -----------------------------------------------------------------------------------------------*/

const BUBBLE_INPUT_NAME = 'SliderBubbleInput';

type SliderBubbleInputElement = React.ComponentRef<typeof Primitive.input>;
type PrimitiveInputProps = React.ComponentPropsWithoutRef<typeof Primitive.input>;
interface SliderBubbleInputProps extends Omit<PrimitiveInputProps, 'value'> {}

const SliderBubbleInput = /* @__PURE__ */ React.forwardRef<
  SliderBubbleInputElement,
  SliderBubbleInputProps
>(
  // blank line to reduce diff noise
  function SliderBubbleInput(
    { __scopeSlider, onInput, ...props }: ScopedProps<SliderBubbleInputProps>,
    forwardedRef,
  ) {
    const { index, value, name, form } = useSliderThumbContext(BUBBLE_INPUT_NAME, __scopeSlider);
    const { userRequestedValues } = useSliderContext(BUBBLE_INPUT_NAME, __scopeSlider);
    const ref = React.useRef<SliderBubbleInputElement>(null);
    const composedRefs = useComposedRefs(ref, forwardedRef);

    const shouldStopInputPropagationRef = React.useRef(false);
    const prevValueRef = React.useRef(value);

    const handledUserRequestedValuesRef = React.useRef(userRequestedValues);
    const prevUserRequestedValuesRef = React.useRef(userRequestedValues);

    // Bubble value change to parents (e.g form change event)
    React.useEffect(() => {
      const input = ref.current;
      if (!input) {
        return;
      }

      const inputProto = window.HTMLInputElement.prototype;
      const descriptor = Object.getOwnPropertyDescriptor(inputProto, 'value') as PropertyDescriptor;
      const setValue = descriptor.set;

      const prevValue = prevValueRef.current;
      const valueChanged = prevValue !== value;
      prevValueRef.current = value;
      const isUserRequestFromThisRender =
        userRequestedValues !== prevUserRequestedValuesRef.current;
      prevUserRequestedValuesRef.current = userRequestedValues;

      if (valueChanged && setValue) {
        const hasUnhandledUserRequest =
          userRequestedValues !== handledUserRequestedValuesRef.current;
        handledUserRequestedValuesRef.current = userRequestedValues;
        // A thumb whose value the request changed is user-driven when its
        // value changes in the same render as the request, even if the
        // controlled parent changed it. A single request can change several
        // thumbs when a drag crosses thumbs and the values are re-sorted.
        // Otherwise the value must match the request, so a parent moving other
        // thumbs or applying the request later stays programmatic unless it
        // applies the requested value.
        const requestedValue = userRequestedValues?.[index];
        const isUserInteraction =
          hasUnhandledUserRequest &&
          ((isUserRequestFromThisRender && requestedValue !== prevValue) ||
            requestedValue === value);

        shouldStopInputPropagationRef.current = !isUserInteraction;
        const event = new Event('input', { bubbles: true });
        setValue.call(input, value);
        input.dispatchEvent(event);
        shouldStopInputPropagationRef.current = false;
      }
    }, [index, value, userRequestedValues]);

    /**
     * We purposefully do not use `type="hidden"` here otherwise forms that
     * wrap it will not be able to access its value via the FormData API.
     *
     * We purposefully do not add the `value` attribute here to allow the value
     * to be set programmatically and bubble to any parent form `onChange` event.
     * Adding the `value` will cause React to consider the programmatic
     * dispatch a duplicate and it will get swallowed.
     */
    return (
      <Primitive.input
        style={{ display: 'none' }}
        name={name}
        form={form}
        {...props}
        ref={composedRefs}
        defaultValue={value}
        onInput={composeEventHandlers(onInput, (event) => {
          if (shouldStopInputPropagationRef.current) {
            event.stopPropagation();
          }
        })}
      />
    );
  },
);

/* -----------------------------------------------------------------------------------------------*/

function getNextSortedValues(prevValues: number[] = [], nextValue: number, atIndex: number) {
  const nextValues = [...prevValues];
  nextValues[atIndex] = nextValue;
  return nextValues.sort((a, b) => a - b);
}

function convertValueToPercentage(value: number, min: number, max: number) {
  const maxSteps = max - min;
  const percentPerStep = 100 / maxSteps;
  const percentage = percentPerStep * (value - min);
  return clamp(percentage, [0, 100]);
}

/**
 * Returns a label for each thumb when there are two or more thumbs
 */
function getLabel(index: number, totalValues: number) {
  if (totalValues > 2) {
    return `Value ${index + 1} of ${totalValues}`;
  } else if (totalValues === 2) {
    return ['Minimum', 'Maximum'][index];
  } else {
    return undefined;
  }
}

/**
 * Returns the thumb that contains `target`, so that pressing an element inside
 * a thumb is handled the same as pressing the thumb itself.
 */
function getThumbContainingTarget(thumbs: Set<HTMLSpanElement>, target: EventTarget | null) {
  return [...thumbs].find((thumb) => thumb.contains(target as Node | null));
}

/**
 * Returns the client positions of a thumb's center at the minimum and maximum
 * values, both where the thumb is drawn (`visual`) and where the pointer maps
 * to those values (`pointer`).
 *
 * Edge-aligned thumbs stop half their size short of each edge, so larger
 * thumbs travel a shorter distance. `edge-proportional` still maps the pointer
 * across the whole slider so that the value is proportional to the pointer's
 * position, which means its thumbs move slightly less than the pointer.
 */
function getThumbTravel(
  { startPosition, endPosition }: SlideBounds,
  thumbSize: number,
  thumbAlignment: ThumbAlignment,
): { visual: [number, number]; pointer: [number, number] } {
  const direction = Math.sign(endPosition - startPosition);
  const fullTravel: [number, number] = [startPosition, endPosition];
  const insetTravel: [number, number] = [
    startPosition + (thumbSize / 2) * direction,
    endPosition - (thumbSize / 2) * direction,
  ];
  switch (thumbAlignment) {
    case 'edge': {
      return { visual: insetTravel, pointer: insetTravel };
    }
    case 'edge-proportional': {
      return { visual: insetTravel, pointer: fullTravel };
    }
    case 'center': {
      return { visual: fullTravel, pointer: fullTravel };
    }
    default: {
      thumbAlignment satisfies never;
      return { visual: fullTravel, pointer: fullTravel };
    }
  }
}

/**
 * Returns how far the pointer is from the center of the thumb it pressed, so
 * that the grabbed point stays under the pointer while dragging.
 * `edge-proportional` maps the pointer across the whole slider rather than to
 * where thumbs are drawn, so it doesn't keep this offset and a pressed thumb
 * moves to the value under the pointer instead.
 */
function getGrabOffset(
  pointerPosition: number,
  value: number | undefined,
  {
    slideBounds,
    thumbSize,
    min,
    max,
    thumbAlignment,
  }: {
    slideBounds: SlideBounds;
    thumbSize: number;
    min: number;
    max: number;
    thumbAlignment: ThumbAlignment;
  },
) {
  if (value === undefined || thumbAlignment === 'edge-proportional') {
    return 0;
  }
  const thumbTravel = getThumbTravel(slideBounds, thumbSize, thumbAlignment);
  const thumbCenter = linearScale([min, max], thumbTravel.pointer)(clamp(value, [min, max]));
  return pointerPosition - thumbCenter;
}

/**
 * Returns the index of the thumb to move when the track is pressed: the nearest
 * by value with `edge-proportional`, otherwise the one whose edge is nearest
 * the pointer on screen, since that thumb lands under the pointer.
 *
 * Thumbs that would have to pass a neighbor to reach the pointer are skipped
 * unless none can reach it, as sorting would hand the value to another thumb or
 * `preserveThumbOrder` would stop it short.
 */
function getClosestThumbIndex(
  pointerPosition: number,
  values: number[],
  {
    slideBounds,
    thumbSizes,
    min,
    max,
    thumbAlignment,
  }: {
    slideBounds: SlideBounds;
    thumbSizes: number[];
    min: number;
    max: number;
    thumbAlignment: ThumbAlignment;
  },
) {
  if (values.length === 0) {
    return -1;
  }

  if (values.length === 1) {
    return 0;
  }

  const thumbs = values.map((value, index) => {
    const thumbSize = thumbSizes[index] ?? 0;
    const thumbTravel = getThumbTravel(slideBounds, thumbSize, thumbAlignment);
    const pointerValue = linearScale(thumbTravel.pointer, [min, max])(pointerPosition);
    const thumbCenter = linearScale([min, max], thumbTravel.visual)(value);
    const previousValue = values[index - 1] ?? -Infinity;
    const nextValue = values[index + 1] ?? Infinity;
    return {
      index,
      distance:
        thumbAlignment === 'edge-proportional'
          ? Math.abs(pointerValue - value)
          : Math.abs(pointerPosition - thumbCenter) - thumbSize / 2,
      canReachPointer: pointerValue >= previousValue && pointerValue <= nextValue,
    };
  });
  const reachableThumbs = thumbs.filter((thumb) => thumb.canReachPointer);
  const candidateThumbs = reachableThumbs.length > 0 ? reachableThumbs : thumbs;
  const closestThumb = candidateThumbs.reduce((closest, thumb) =>
    thumb.distance < closest.distance ? thumb : closest,
  );
  return closestThumb.index;
}

/**
 * Offsets the thumb center point while sliding to ensure it remains
 * within the bounds of the slider when reaching the edges
 */
function getThumbInBoundsOffset(width: number, left: number, direction: number) {
  const halfWidth = width / 2;
  const halfPercent = 50;
  const offset = linearScale([0, halfPercent], [0, halfWidth]);
  return (halfWidth - offset(left) * direction) * direction;
}

/**
 * Returns how far an `edge` thumb's center is drawn from its percentage towards
 * the end of the slider, as its center travels from half its size in from the
 * start to half its size in from the end.
 */
function getThumbCenterOffset(thumbSize: number, percent: number) {
  const halfThumbSize = thumbSize / 2;
  return (halfThumbSize * (50 - percent)) / 50;
}

type RangeEnd = { percent: number; offset: number };

function getRangeStartEdgePosition(ends: RangeEnd[]) {
  if (ends.every((end) => end.offset === 0)) {
    return Math.min(...ends.map((end) => end.percent)) + '%';
  }
  return `min(${ends.map(getRangeEndPosition).join(', ')})`;
}

function getRangeEndEdgePosition(ends: RangeEnd[]) {
  if (ends.every((end) => end.offset === 0)) {
    return 100 - Math.max(...ends.map((end) => end.percent)) + '%';
  }
  return `calc(100% - max(${ends.map(getRangeEndPosition).join(', ')}))`;
}

function getRangeEndPosition(end: RangeEnd) {
  return end.offset ? `${end.percent}% + ${end.offset}px` : end.percent + '%';
}

/**
 * Gets an array of steps between each value.
 *
 * @example
 * // returns [1, 9]
 * getStepsBetweenValues([10, 11, 20]);
 */
function getStepsBetweenValues(values: number[]) {
  return values.slice(0, -1).map((value, index) => values[index + 1]! - value);
}

/**
 * Verifies the minimum steps between all values is greater than or equal
 * to the expected minimum steps.
 *
 * @example
 * // returns false
 * hasMinStepsBetweenValues([1,2,3], 2);
 *
 * @example
 * // returns true
 * hasMinStepsBetweenValues([1,2,3], 1);
 */
function hasMinStepsBetweenValues(values: number[], minStepsBetweenValues: number) {
  if (minStepsBetweenValues > 0) {
    const stepsBetweenValues = getStepsBetweenValues(values);
    const actualMinStepsBetweenValues = Math.min(...stepsBetweenValues);
    // Allow a few units of floating-point error, which grows with the
    // magnitude of the values.
    const tolerance = Math.max(...values.map(Math.abs), minStepsBetweenValues) * Number.EPSILON * 4;
    return actualMinStepsBetweenValues >= minStepsBetweenValues - tolerance;
  }
  return true;
}

// https://github.com/tmcw-up-for-adoption/simple-linear-scale/blob/master/index.js
function linearScale(input: readonly [number, number], output: readonly [number, number]) {
  return (value: number) => {
    if (input[0] === input[1] || output[0] === output[1]) return output[0];
    const ratio = (output[1] - output[0]) / (input[1] - input[0]);
    return output[0] + ratio * (value - input[0]);
  };
}

function getDecimalCount(value: number) {
  if (!Number.isFinite(value)) return 0;

  const str = value.toString();

  // Numbers with a magnitude below 1e-6 (or very large numbers) are serialized
  // in scientific notation (e.g. `1e-7`), so we can't just count the digits
  // after the decimal point.
  // https://github.com/radix-ui/primitives/issues/3852
  if (str.includes('e')) {
    const [coefficient, exponent] = str.split('e');
    const decimalPart = coefficient!.split('.')[1] || '';
    const exponentNum = Number(exponent);
    return Math.max(0, decimalPart.length - exponentNum);
  }

  const decimalPart = str.split('.')[1];
  return decimalPart ? decimalPart.length : 0;
}

function roundValue(value: number, decimalCount: number) {
  const rounder = Math.pow(10, decimalCount);
  const scaled = value * rounder;
  return Number.isFinite(scaled) ? Math.round(scaled) / rounder : value;
}

/**
 * Adds two numbers, rounding the result to the precision of its operands so
 * that it doesn't carry floating-point error.
 *
 * @example
 * // returns 0.325 rather than 0.32499999999999996
 * addValues(0.425, -0.1);
 */
function addValues(a: number, b: number) {
  const decimalCount = Math.max(getDecimalCount(a), getDecimalCount(b));
  return roundToOperandPrecision(a + b, decimalCount, Math.abs(a) + Math.abs(b));
}

/**
 * Multiplies two numbers, rounding the result to the precision of its operands
 * so that it doesn't carry floating-point error.
 *
 * @example
 * // returns 0.3 rather than 0.30000000000000004
 * multiplyValues(3, 0.1);
 */
function multiplyValues(a: number, b: number) {
  const decimalCount = getDecimalCount(a) + getDecimalCount(b);
  return roundToOperandPrecision(a * b, decimalCount, Math.abs(a * b));
}

/**
 * Rounds the result of an operation to `decimalCount` places when `magnitude`
 * fits in the 15 significant digits that doubles hold reliably. Beyond that,
 * rounding would shift the result instead of removing floating-point error.
 */
function roundToOperandPrecision(value: number, decimalCount: number, magnitude: number) {
  if (magnitude * Math.pow(10, decimalCount) >= 1e15) {
    return value;
  }
  return roundValue(value, decimalCount);
}

function getNextStepValue(
  value: number,
  {
    min,
    step,
    direction,
    multiplier,
  }: {
    min: number;
    step: number;
    direction: number;
    multiplier: number;
  },
) {
  const decimalCount = Math.max(getDecimalCount(min), getDecimalCount(step));
  const stepsFromMin = (value - min) / step;
  const nearestSteps = Math.round(stepsFromMin);
  const isAligned =
    roundValue(nearestSteps * step + min, decimalCount) === roundValue(value, decimalCount);

  let nextSteps: number;
  if (isAligned) {
    nextSteps = nearestSteps + multiplier * direction;
  } else if (direction > 0) {
    nextSteps = Math.ceil(stepsFromMin);
  } else {
    nextSteps = Math.floor(stepsFromMin);
  }

  return roundValue(nextSteps * step + min, decimalCount);
}

function isFunction(value: unknown): value is (...args: any[]) => any {
  return typeof value === 'function';
}

export {
  createSliderScope,
  //
  Slider,
  SliderTrack,
  SliderRange,
  SliderThumb,
  SliderThumbProvider,
  SliderThumbTrigger,
  SliderBubbleInput,
  //
  Slider as Root,
  SliderTrack as Track,
  SliderRange as Range,
  SliderThumb as Thumb,
  SliderThumbProvider as ThumbProvider,
  SliderThumbTrigger as ThumbTrigger,
  SliderBubbleInput as BubbleInput,
};
export type {
  SliderProps,
  SliderTrackProps,
  SliderRangeProps,
  SliderThumbProps,
  SliderThumbProviderProps,
  SliderThumbTriggerProps,
  SliderBubbleInputProps,
};
