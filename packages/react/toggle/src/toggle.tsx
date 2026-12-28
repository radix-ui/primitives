import * as React from 'react';
import { useControllableState } from '@radix-ui/utils/react/use-controllable-state';
import { Primitive } from '@radix-ui/react-primitive';
import { composeEventHandlers } from '@radix-ui/utils/dom';

/* -------------------------------------------------------------------------------------------------
 * Toggle
 * -----------------------------------------------------------------------------------------------*/

const NAME = 'Toggle';

type ToggleElement = React.ComponentRef<typeof Primitive.button>;
type PrimitiveButtonProps = React.ComponentPropsWithoutRef<typeof Primitive.button>;
interface ToggleProps extends PrimitiveButtonProps {
  /**
   * The controlled state of the toggle.
   */
  pressed?: boolean | undefined;
  /**
   * The state of the toggle when initially rendered. Use `defaultPressed`
   * if you do not need to control the state of the toggle.
   * @defaultValue false
   */
  defaultPressed?: boolean | undefined;
  /**
   * The callback that fires when the state of the toggle changes.
   */
  onPressedChange?: { bivarianceHack(pressed: boolean): void }['bivarianceHack'] | undefined;
}

const Toggle = /* @__PURE__ */ React.forwardRef<ToggleElement, ToggleProps>(
  function Toggle(props, forwardedRef) {
    const { pressed: pressedProp, defaultPressed, onPressedChange, ...buttonProps } = props;

    const [pressed, setPressed] = useControllableState({
      prop: pressedProp,
      onChange: onPressedChange,
      defaultProp: defaultPressed ?? false,
      caller: NAME,
    });

    return (
      <Primitive.button
        type="button"
        aria-pressed={pressed}
        data-state={pressed ? 'on' : 'off'}
        data-disabled={props.disabled ? '' : undefined}
        {...buttonProps}
        ref={forwardedRef}
        onClick={composeEventHandlers(props.onClick, () => {
          if (!props.disabled) {
            setPressed(!pressed);
          }
        })}
      />
    );
  },
);

/* ---------------------------------------------------------------------------------------------- */

export {
  Toggle,
  //
  Toggle as Root,
};
export type { ToggleProps };
