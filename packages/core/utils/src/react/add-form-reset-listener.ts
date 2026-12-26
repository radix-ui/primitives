import { getOwnerWindow } from '../dom.js';

type ResetCallback = (event: Event, submitting: boolean) => void;
type PendingReset = (submitting?: boolean) => void;

const pendingResets = new WeakMap<HTMLFormElement, Set<PendingReset>>();

/** Runs a reset callback only once event dispatch has finished and the reset was not canceled. */
export function addFormResetListener(form: HTMLFormElement, callback: ResetCallback) {
  const ownerWindow = getOwnerWindow(form);
  let pending = pendingResets.get(form);
  if (!pending) {
    pending = new Set();
    pendingResets.set(form, pending);
  }
  const formResets = pending;
  const cleanups = new Set<() => void>();

  function handleReset(event: Event) {
    let timer: number | undefined;
    function cleanup() {
      ownerWindow.clearTimeout(timer);
      formResets.delete(run);
      cleanups.delete(cleanup);
    }
    function run(submitting = false) {
      if (!formResets.has(run) || event.eventPhase !== event.NONE) {
        return;
      }
      cleanup();
      if (!event.defaultPrevented) {
        callback(event, submitting);
      }
    }
    formResets.add(run);
    cleanups.add(cleanup);
    queueMicrotask(() => {
      // A user-triggered native reset can run microtasks between listeners.
      // In that case wait for the next task, not just the next microtask.
      if (formResets.has(run) && event.eventPhase !== event.NONE) {
        timer = ownerWindow.setTimeout(run);
      } else {
        run();
      }
    });
  }

  form.addEventListener('reset', handleReset);
  return () => {
    form.removeEventListener('reset', handleReset);
    for (const cleanup of cleanups) {
      cleanup();
    }
  };
}

/** A form may be submitted in the same script task, right after form.reset(). */
export function flushPendingFormResets(form: HTMLFormElement) {
  for (const run of Array.from(pendingResets.get(form) ?? [])) {
    run(true);
  }
}
