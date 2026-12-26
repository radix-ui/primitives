import { describe, it, expect, vi } from 'vitest';
import { addFormResetListener, flushPendingFormResets } from './add-form-reset-listener.js';

describe('addFormResetListener', () => {
  it('honors cancellation by a native listener attached later', async () => {
    const form = document.createElement('form');
    const callback = vi.fn();
    const cleanup = addFormResetListener(form, callback);
    form.addEventListener('reset', (event) => event.preventDefault());
    form.reset();
    await Promise.resolve();
    expect(callback).not.toHaveBeenCalled();
    cleanup();
  });

  it('handles a normal reset even inside a shadow root', async () => {
    const host = document.createElement('div');
    const form = document.createElement('form');
    host.attachShadow({ mode: 'open' }).append(form);
    const callback = vi.fn();
    const cleanup = addFormResetListener(form, callback);
    form.addEventListener('reset', (event) => event.stopPropagation());
    form.reset();
    await Promise.resolve();
    expect(callback).toHaveBeenCalledTimes(1);
    cleanup();
  });

  it('does not call handlers removed before the reset finishes', async () => {
    const form = document.createElement('form');
    const callback = vi.fn();
    const cleanup = addFormResetListener(form, callback);
    form.reset();
    cleanup();
    await Promise.resolve();
    expect(callback).not.toHaveBeenCalled();
  });

  it('flushes completed resets only once before a same-task submission', async () => {
    const form = document.createElement('form');
    const callback = vi.fn();
    const cleanup = addFormResetListener(form, callback);
    form.reset();
    flushPendingFormResets(form);
    expect(callback).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    expect(callback).toHaveBeenCalledTimes(1);
    cleanup();
  });
});
