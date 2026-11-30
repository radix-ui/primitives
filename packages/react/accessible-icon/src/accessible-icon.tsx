import * as React from 'react';
import * as VisuallyHiddenPrimitive from '@radix-ui/react-visually-hidden';

interface AccessibleIconProps {
  children?: React.ReactNode | undefined;
  /**
   * The accessible label for the icon. This label will be visually hidden but announced to screen
   * reader users, similar to `alt` text for `img` tags.
   */
  label: string;
}

const AccessibleIcon: React.FC<AccessibleIconProps> = ({ children, label }) => {
  const child = React.Children.only(useUnwrappedLazy(children));
  return (
    <>
      {React.cloneElement(child as React.ReactElement<React.SVGAttributes<SVGElement>>, {
        // accessibility
        'aria-hidden': 'true',
        focusable: 'false', // See: https://allyjs.io/tutorials/focusing-in-svg.html#making-svg-elements-focusable
      })}
      <VisuallyHiddenPrimitive.Root>{label}</VisuallyHiddenPrimitive.Root>
    </>
  );
};

const REACT_LAZY_TYPE = Symbol.for('react.lazy');

interface LazyReference {
  $$typeof: typeof REACT_LAZY_TYPE;
  _payload: PromiseLike<React.ReactNode>;
}

function isLazyReference(value: unknown): value is LazyReference {
  return (
    value != null &&
    typeof value === 'object' &&
    '$$typeof' in value &&
    value.$$typeof === REACT_LAZY_TYPE &&
    '_payload' in value &&
    isPromiseLike(value._payload)
  );
}

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return typeof value === 'object' && value !== null && 'then' in value;
}

function useUnwrappedLazy(value: React.ReactNode): React.ReactNode {
  let unwrapped: unknown = value;
  while (isLazyReference(unwrapped) && typeof use === 'function') {
    unwrapped = use(unwrapped._payload);
  }
  return unwrapped as React.ReactNode;
}

const use: typeof React.use | undefined = (React as any)[' use '.trim().toString()];

export {
  AccessibleIcon,
  //
  AccessibleIcon as Root,
};
export type { AccessibleIconProps };
