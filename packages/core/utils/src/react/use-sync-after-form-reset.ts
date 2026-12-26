import * as React from 'react';
import { flushSync } from 'react-dom';
import { addFormResetListener, flushPendingFormResets } from './add-form-reset-listener.js';

type FormControl = HTMLInputElement | HTMLSelectElement;

/**
 * Keeps a native form control in sync with React state when its form resets.
 *
 * The browser resets the control after all `reset` listeners run, which can be
 * after React renders the reset, or when a controlled parent ignores it. The
 * control is re-synced once the reset is done.
 *
 * This isn't exported from `@radix-ui/utils/react` because that is also used by
 * packages that don't depend on `react-dom`.
 *
 * @param control The native control, or a ref to it.
 * @param form The `form` attribute of the control.
 * @param syncControl Applies the latest state to the control. Must be stable.
 */
export function useSyncAfterFormReset(
  control: FormControl | React.RefObject<FormControl | null> | null,
  form: string | undefined,
  syncControl: () => void,
) {
  // Updated in the same batch as the state that the reset changes, so it tells
  // whether React has rendered the outcome of the last reset.
  const [resetCount, setResetCount] = React.useState(0);
  const lastResetCountRef = React.useRef(0);
  const renderedResetCountRef = React.useRef(0);
  React.useEffect(() => {
    renderedResetCountRef.current = resetCount;
  }, [resetCount]);

  React.useEffect(() => {
    const element = control && 'current' in control ? control.current : control;
    const associatedForm = element?.form;
    if (!associatedForm) {
      return;
    }

    let timerId: number | undefined;

    const handleReset = (_event: Event, submitting: boolean) => {
      lastResetCountRef.current += 1;
      setResetCount(lastResetCountRef.current);

      // The reset is now complete. A same-task submit will flush all reset
      // state changes before syncing the control.
      if (!submitting) {
        syncControl();
      }
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        timerId = undefined;
        syncControl();
      });
    };

    // The form can be submitted right after it resets, before React renders the
    // reset. Whether a controlled parent accepts the reset is only known once it
    // renders, so that has to happen before the form's values are read.
    const handleSubmit = () => {
      flushPendingFormResets(associatedForm);
      const isResetPending = timerId !== undefined;
      if (!isResetPending) {
        return;
      }
      flushSync(() => void 0);
      // React can't always flush the reset. The state is outdated in that case,
      // so the control keeps the value that the browser restored.
      if (renderedResetCountRef.current === lastResetCountRef.current) {
        syncControl();
      }
    };

    const removeResetListener = addFormResetListener(associatedForm, handleReset);
    // Capture so that it runs before any listener that reads the form's values
    associatedForm.addEventListener('submit', handleSubmit, { capture: true });
    return () => {
      removeResetListener();
      associatedForm.removeEventListener('submit', handleSubmit, { capture: true });
      window.clearTimeout(timerId);
    };
  }, [control, form, syncControl]);
}
