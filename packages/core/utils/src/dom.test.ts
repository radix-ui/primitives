import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addFormResetListener,
  findVisible,
  getActiveElement,
  getNextTabbableCandidates,
  getOwnerDocument,
  getOwnerWindow,
  getRootActiveElement,
  getTabbableCandidates,
  getTabbableEdges,
  isDocument,
  isFormElement,
  isHidden,
  isNode,
  isShadowRoot,
  isTabbableCandidate,
  toValidId,
} from './dom';

describe('toValidId', () => {
  it('returns non-empty strings as they are', () => {
    expect(toValidId('label')).toBe('label');
  });

  it('converts numbers to strings', () => {
    expect(toValidId(0)).toBe('0');
    expect(toValidId(12)).toBe('12');
  });

  it('returns undefined when there is no usable id', () => {
    expect(toValidId('')).toBeUndefined();
    expect(toValidId(undefined)).toBeUndefined();
    expect(toValidId(null)).toBeUndefined();
  });
});

describe('getTabbableCandidates', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('returns tabbable descendants in tree order', () => {
    document.body.innerHTML = `
      <div id="container">
        <button id="first">First</button>
        <a id="link" href="#link">Link</a>
        <input id="input" />
        <div id="tabbable" tabindex="0"></div>
      </div>
    `;
    const container = document.getElementById('container')!;

    expect(getTabbableCandidates(container).map((node) => node.id)).toEqual([
      'first',
      'link',
      'input',
      'tabbable',
    ]);
  });

  it('skips disabled, hidden, and unfocusable elements', () => {
    document.body.innerHTML = `
      <div id="container">
        <button id="enabled">Enabled</button>
        <button id="disabled" disabled>Disabled</button>
        <button id="hidden" hidden>Hidden</button>
        <input id="hidden-input" type="hidden" />
        <div id="not-tabbable" tabindex="-1"></div>
        <button id="last">Last</button>
      </div>
    `;
    const container = document.getElementById('container')!;

    expect(getTabbableCandidates(container).map((node) => node.id)).toEqual(['enabled', 'last']);
  });

  it('only includes the checked radio in a group', () => {
    document.body.innerHTML = `
      <div id="container">
        <input id="a" type="radio" name="size" />
        <input id="b" type="radio" name="size" checked />
        <input id="c" type="radio" name="size" />
      </div>
    `;
    const container = document.getElementById('container')!;

    expect(getTabbableCandidates(container).map((node) => node.id)).toEqual(['b']);
  });

  it('includes every radio in a group with nothing checked', () => {
    document.body.innerHTML = `
      <div id="container">
        <input id="a" type="radio" name="size" />
        <input id="b" type="radio" name="size" />
      </div>
    `;
    const container = document.getElementById('container')!;

    expect(getTabbableCandidates(container).map((node) => node.id)).toEqual(['a', 'b']);
  });

  it('uses a custom `acceptNode` in place of the default check', () => {
    document.body.innerHTML = `
      <div id="container">
        <input id="a" type="radio" name="size" />
        <input id="b" type="radio" name="size" checked />
        <button id="disabled" disabled>Disabled</button>
      </div>
    `;
    const container = document.getElementById('container')!;
    const candidates = getTabbableCandidates(container, {
      acceptNode: (node) =>
        isTabbableCandidate(node) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP,
    });

    expect(candidates.map((node) => node.id)).toEqual(['a', 'b']);
  });

  it('separates radio groups by name and form', () => {
    document.body.innerHTML = `
      <div id="container">
        <form>
          <input id="form-one-a" type="radio" name="size" checked />
          <input id="form-one-b" type="radio" name="size" />
        </form>
        <form>
          <input id="form-two-a" type="radio" name="size" />
          <input id="form-two-b" type="radio" name="size" checked />
        </form>
        <input id="color" type="radio" name="color" />
        <input id="unnamed-a" type="radio" checked />
        <input id="unnamed-b" type="radio" />
      </div>
    `;
    const container = document.getElementById('container')!;

    expect(getTabbableCandidates(container).map((node) => node.id)).toEqual([
      'form-one-a',
      'form-two-b',
      'color',
      'unnamed-a',
      'unnamed-b',
    ]);
  });

  it('skips unchecked radios when the checked one is outside of the container', () => {
    document.body.innerHTML = `
      <input type="radio" name="size" checked />
      <div id="container">
        <input id="a" type="radio" name="size" />
        <button id="last">Last</button>
      </div>
    `;
    const container = document.getElementById('container')!;

    expect(getTabbableCandidates(container).map((node) => node.id)).toEqual(['last']);
  });

  it.each(['disabled', 'hidden', 'tabindex="-1"', 'style="display: none"'])(
    'includes the unchecked radios when the checked one has `%s`',
    (attribute) => {
      document.body.innerHTML = `
        <div id="container">
          <input id="a" type="radio" name="size" />
          <input id="b" type="radio" name="size" checked ${attribute} />
          <input id="c" type="radio" name="size" />
        </div>
      `;
      const container = document.getElementById('container')!;
      const candidates = getTabbableCandidates(container).map((node) => node.id);

      expect(candidates).toContain('a');
      expect(candidates).toContain('c');
    },
  );

  it('skips elements in a disabled fieldset, except in its first legend', () => {
    document.body.innerHTML = `
      <div id="container">
        <fieldset disabled>
          <legend><button id="in-legend">In legend</button></legend>
          <button id="in-fieldset">In fieldset</button>
        </fieldset>
        <button id="last">Last</button>
      </div>
    `;
    const container = document.getElementById('container')!;

    expect(getTabbableCandidates(container).map((node) => node.id)).toEqual(['in-legend', 'last']);
  });

  it('includes the unchecked radios when the checked one is in a disabled fieldset', () => {
    document.body.innerHTML = `
      <div id="container">
        <button id="first">First</button>
        <fieldset disabled>
          <input id="a" type="radio" name="size" checked />
        </fieldset>
        <input id="b" type="radio" name="size" />
      </div>
    `;
    const container = document.getElementById('container')!;

    expect(getTabbableCandidates(container).map((node) => node.id)).toEqual(['first', 'b']);
  });

  it('includes the unchecked radios when the checked one is inert', () => {
    document.body.innerHTML = `
      <div id="container">
        <div inert>
          <input id="a" type="radio" name="size" checked />
        </div>
        <input id="b" type="radio" name="size" />
      </div>
    `;
    const container = document.getElementById('container')!;

    expect(getTabbableCandidates(container).map((node) => node.id)).toContain('b');
  });

  it('includes `position` even if it is not a tab stop', () => {
    document.body.innerHTML = `
      <div id="container">
        <button id="first">First</button>
        <input id="a" type="radio" name="size" />
        <input id="b" type="radio" name="size" checked />
        <div id="not-tabbable" tabindex="-1"></div>
      </div>
    `;
    const container = document.getElementById('container')!;
    const uncheckedRadio = document.getElementById('a')!;
    const notTabbable = document.getElementById('not-tabbable')!;

    expect(
      getTabbableCandidates(container, { position: uncheckedRadio }).map((node) => node.id),
    ).toEqual(['first', 'a', 'b']);
    expect(
      getTabbableCandidates(container, { position: notTabbable }).map((node) => node.id),
    ).toEqual(['first', 'b', 'not-tabbable']);
  });
});

describe('getNextTabbableCandidates', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('returns the candidates after the element', () => {
    document.body.innerHTML = `
      <div id="container">
        <button id="first">First</button>
        <button id="middle">Middle</button>
        <button id="last">Last</button>
      </div>
    `;
    const candidates = getTabbableCandidates(document.getElementById('container')!);
    const middle = document.getElementById('middle')!;

    expect(getNextTabbableCandidates(candidates, middle).map((node) => node.id)).toEqual(['last']);
  });

  it('returns every candidate when the element is not one of them', () => {
    document.body.innerHTML = `
      <div id="container">
        <button id="first">First</button>
        <button id="last">Last</button>
      </div>
    `;
    const candidates = getTabbableCandidates(document.getElementById('container')!);

    expect(getNextTabbableCandidates(candidates, document.body).map((node) => node.id)).toEqual([
      'first',
      'last',
    ]);
    expect(getNextTabbableCandidates(candidates, null).map((node) => node.id)).toEqual([
      'first',
      'last',
    ]);
  });

  it('leaves a radio group with nothing checked, keeping other elements between its radios', () => {
    document.body.innerHTML = `
      <div id="container">
        <input id="a" type="radio" name="size" />
        <button id="middle">Middle</button>
        <input id="b" type="radio" name="size" />
        <input id="color" type="radio" name="color" />
      </div>
    `;
    const candidates = getTabbableCandidates(document.getElementById('container')!);
    const radio = document.getElementById('a')!;

    expect(getNextTabbableCandidates(candidates, radio).map((node) => node.id)).toEqual([
      'middle',
      'color',
    ]);
  });

  it('keeps the checked radio when moving from an unchecked one', () => {
    document.body.innerHTML = `
      <div id="container">
        <input id="a" type="radio" name="size" />
        <input id="b" type="radio" name="size" checked />
      </div>
    `;
    const radio = document.getElementById('a')!;
    const candidates = getTabbableCandidates(document.getElementById('container')!, {
      position: radio,
    });

    expect(getNextTabbableCandidates(candidates, radio).map((node) => node.id)).toEqual(['b']);
  });
});

describe('type checks for nodes in a document from another window', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('checks for nodes', () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeDocument = iframe.contentDocument!;

    expect(iframeDocument.body).not.toBeInstanceOf(Node);
    expect(isNode(iframeDocument.body)).toBe(true);
    expect(isNode(iframeDocument)).toBe(true);
    expect(isNode(document.body)).toBe(true);
    expect(isNode(iframe.contentWindow)).toBe(false);
    expect(isNode(window)).toBe(false);
    expect(isNode(null)).toBe(false);
  });

  it('checks for shadow roots', () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeDocument = iframe.contentDocument!;
    const shadowRoot = iframeDocument.createElement('div').attachShadow({ mode: 'open' });

    expect(shadowRoot).not.toBeInstanceOf(ShadowRoot);
    expect(isShadowRoot(shadowRoot)).toBe(true);
    expect(isShadowRoot(document.createElement('div').attachShadow({ mode: 'open' }))).toBe(true);
    expect(isShadowRoot(iframeDocument)).toBe(false);
    expect(isShadowRoot(iframeDocument.createDocumentFragment())).toBe(false);
    // Links also have a `host` property
    expect(isShadowRoot(iframeDocument.createElement('a'))).toBe(false);
  });

  it('checks for form elements', () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeDocument = iframe.contentDocument!;
    const form = iframeDocument.createElement('form');

    expect(form).not.toBeInstanceOf(HTMLFormElement);
    expect(isFormElement(form)).toBe(true);
    expect(isFormElement(document.createElement('form'))).toBe(true);
    expect(isFormElement(iframeDocument.createElement('div'))).toBe(false);
    expect(isFormElement(null)).toBe(false);
  });
});

describe('isHidden', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('treats visibility hidden and display none as hidden', () => {
    document.body.innerHTML = `
      <div id="visible">Visible</div>
      <div id="visibility" style="visibility: hidden">Hidden</div>
      <div id="display" style="display: none">Hidden</div>
    `;

    expect(isHidden(document.getElementById('visible')!, {})).toBe(false);
    expect(isHidden(document.getElementById('visibility')!, {})).toBe(true);
    expect(isHidden(document.getElementById('display')!, {})).toBe(true);
  });
});

describe('findVisible', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('returns the first visible element, checking visibility up to the container', () => {
    document.body.innerHTML = `
      <div id="container">
        <button id="hidden" style="display: none">Hidden</button>
        <button id="visible">Visible</button>
      </div>
    `;
    const container = document.getElementById('container')!;
    const hidden = document.getElementById('hidden')!;
    const visible = document.getElementById('visible')!;

    expect(findVisible([hidden, visible], container)).toBe(visible);
  });
});

describe('getTabbableEdges', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('returns the first and last visible tabbable elements', () => {
    document.body.innerHTML = `
      <div id="container">
        <button id="first">First</button>
        <button id="middle">Middle</button>
        <button id="last">Last</button>
      </div>
    `;
    const container = document.getElementById('container')!;

    expect(getTabbableEdges(container).map((node) => node?.id)).toEqual(['first', 'last']);
  });
});

describe('getActiveElement', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('returns the focused element inside a frame', () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const input = iframe.contentDocument!.createElement('input');
    iframe.contentDocument!.body.append(input);
    input.focus();

    expect(document.activeElement).toBe(iframe);
    expect(getActiveElement(document)).toBe(input);
  });

  it('returns the focused element inside a frame whose document has no body', () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const frameDocument = iframe.contentDocument!;
    const svg = frameDocument.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('tabindex', '0');
    frameDocument.body.replaceWith(svg);
    svg.focus();

    expect(frameDocument.body).toBeNull();
    expect(document.activeElement).toBe(iframe);
    expect(getActiveElement(document)).toBe(svg);
  });
});

describe('getRootActiveElement', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('returns the focused element in the document', () => {
    document.body.innerHTML = `<button id="trigger">Trigger</button>`;
    const trigger = document.getElementById('trigger')!;
    trigger.focus();

    expect(getRootActiveElement(trigger)).toBe(trigger);
  });

  it('returns the focused element inside an open shadow root', () => {
    document.body.innerHTML = `<div id="host"></div>`;
    const host = document.getElementById('host')!;
    const shadowRoot = host.attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = `<button id="trigger">Trigger</button>`;
    const trigger = shadowRoot.getElementById('trigger')!;
    trigger.focus();

    expect(document.activeElement).toBe(host);
    expect(getRootActiveElement(trigger)).toBe(trigger);
  });

  it('returns the focused element inside a nested shadow root', () => {
    document.body.innerHTML = `<div id="outer-host"></div>`;
    const outerHost = document.getElementById('outer-host')!;
    const outerShadowRoot = outerHost.attachShadow({ mode: 'open' });
    outerShadowRoot.innerHTML = `<div id="inner-host"></div>`;
    const innerHost = outerShadowRoot.getElementById('inner-host')!;
    const innerShadowRoot = innerHost.attachShadow({ mode: 'open' });
    innerShadowRoot.innerHTML = `<button id="trigger">Trigger</button>`;
    const trigger = innerShadowRoot.getElementById('trigger')!;
    trigger.focus();

    expect(document.activeElement).toBe(outerHost);
    expect(getRootActiveElement(trigger)).toBe(trigger);
  });

  it('falls back to the document when focus is outside the shadow root', () => {
    document.body.innerHTML = `
      <button id="outside">Outside</button>
      <div id="host"></div>
    `;
    const outside = document.getElementById('outside')!;
    const host = document.getElementById('host')!;
    const shadowRoot = host.attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = `<button id="trigger">Trigger</button>`;
    const trigger = shadowRoot.getElementById('trigger')!;
    outside.focus();

    expect(shadowRoot.activeElement).toBe(null);
    expect(getRootActiveElement(trigger)).toBe(outside);
  });
});

describe('addFormResetListener', () => {
  let removeListener: (() => void) | undefined;

  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = `
      <div id="container">
        <form id="form"><input id="input" value="initial" /></form>
        <form id="other-form"></form>
      </div>
    `;
  });

  afterEach(() => {
    removeListener?.();
    removeListener = undefined;
    document.body.innerHTML = '';
    vi.useRealTimers();
  });

  it('calls the listener once, before native controls are reset', () => {
    const form = document.getElementById('form') as HTMLFormElement;
    const input = document.getElementById('input') as HTMLInputElement;
    const valuesDuringReset: string[] = [];
    removeListener = addFormResetListener(form, () => valuesDuringReset.push(input.value));

    input.value = 'edited';
    form.reset();
    expect(valuesDuringReset).toEqual(['edited']);
    expect(input.value).toBe('initial');

    vi.runAllTimers();
    expect(valuesDuringReset).toEqual(['edited']);
  });

  it('does not call the listener when the form cancels the event', () => {
    const form = document.getElementById('form') as HTMLFormElement;
    const onReset = vi.fn();
    removeListener = addFormResetListener(form, onReset);
    form.addEventListener('reset', (event) => event.preventDefault());

    form.reset();
    vi.runAllTimers();
    expect(onReset).not.toHaveBeenCalled();
  });

  it('does not call the listener when an ancestor cancels the event', () => {
    const form = document.getElementById('form') as HTMLFormElement;
    const container = document.getElementById('container')!;
    const onReset = vi.fn();
    removeListener = addFormResetListener(form, onReset);
    container.addEventListener('reset', (event) => event.preventDefault());

    form.reset();
    vi.runAllTimers();
    expect(onReset).not.toHaveBeenCalled();
  });

  it('calls the listener when the propagation of the event is stopped', () => {
    const form = document.getElementById('form') as HTMLFormElement;
    const container = document.getElementById('container')!;
    const onReset = vi.fn();
    removeListener = addFormResetListener(form, onReset);
    container.addEventListener('reset', (event) => event.stopPropagation());

    form.reset();
    vi.runAllTimers();
    expect(onReset).toHaveBeenCalledTimes(1);

    form.reset();
    form.reset();
    vi.runAllTimers();
    expect(onReset).toHaveBeenCalledTimes(3);
  });

  it('does not call the listener when the event is canceled and its propagation is stopped', () => {
    const form = document.getElementById('form') as HTMLFormElement;
    const container = document.getElementById('container')!;
    const onReset = vi.fn();
    removeListener = addFormResetListener(form, onReset);
    container.addEventListener('reset', (event) => {
      event.stopPropagation();
      event.preventDefault();
    });

    form.reset();
    vi.runAllTimers();
    expect(onReset).not.toHaveBeenCalled();
  });

  it('does not call the listener when the event is canceled after another form resets', () => {
    const form = document.getElementById('form') as HTMLFormElement;
    const otherForm = document.getElementById('other-form') as HTMLFormElement;
    const container = document.getElementById('container')!;
    const onReset = vi.fn();
    removeListener = addFormResetListener(form, onReset);
    container.addEventListener('reset', (event) => {
      if (event.target === form) {
        otherForm.reset();
        event.preventDefault();
      }
    });

    form.reset();
    vi.runAllTimers();
    expect(onReset).not.toHaveBeenCalled();
  });

  it('checks whether the event is canceled in a shadow root', () => {
    const shadowRoot = document.getElementById('container')!.attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = `<div><form></form></div>`;
    const form = shadowRoot.querySelector('form')!;
    let isCanceled = true;
    const onReset = vi.fn();
    removeListener = addFormResetListener(form, onReset);
    shadowRoot.querySelector('div')!.addEventListener('reset', (event) => {
      if (isCanceled) {
        event.preventDefault();
      }
    });

    form.reset();
    vi.runAllTimers();
    expect(onReset).not.toHaveBeenCalled();

    isCanceled = false;
    form.reset();
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('does not call the listener once it is removed', () => {
    const form = document.getElementById('form') as HTMLFormElement;
    const container = document.getElementById('container')!;
    const onReset = vi.fn();
    removeListener = addFormResetListener(form, onReset);
    // Removed while the event is still being dispatched
    container.addEventListener('reset', () => removeListener?.());

    form.reset();
    form.reset();
    vi.runAllTimers();
    expect(onReset).not.toHaveBeenCalled();
  });
});

describe('getOwnerDocument and getOwnerWindow', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('returns the global document and window for nullish values', () => {
    expect(getOwnerDocument(null)).toBe(document);
    expect(getOwnerDocument(undefined)).toBe(document);
    expect(getOwnerWindow(null)).toBe(window);
    expect(getOwnerWindow(undefined)).toBe(window);
  });

  it('returns the owning document and window for elements in another window', () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeDocument = iframe.contentDocument!;
    const iframeWindow = iframe.contentWindow!;
    const button = iframeDocument.createElement('button');
    iframeDocument.body.append(button);

    expect(getOwnerDocument(button)).toBe(iframeDocument);
    expect(getOwnerWindow(button)).toBe(iframeWindow);
  });

  it('returns the document itself and its defaultView when given a Document node', () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeDocument = iframe.contentDocument!;
    const iframeWindow = iframe.contentWindow!;

    expect(isDocument(iframeDocument)).toBe(true);
    expect(isDocument(iframeDocument.body)).toBe(false);
    expect(getOwnerDocument(iframeDocument)).toBe(iframeDocument);
    expect(getOwnerWindow(iframeDocument)).toBe(iframeWindow);
  });

  it('returns the owning document and window for shadow roots in another window', () => {
    const iframe = document.createElement('iframe');
    document.body.append(iframe);
    const iframeDocument = iframe.contentDocument!;
    const iframeWindow = iframe.contentWindow!;
    const host = iframeDocument.createElement('div');
    const shadowRoot = host.attachShadow({ mode: 'open' });

    expect(getOwnerDocument(shadowRoot)).toBe(iframeDocument);
    expect(getOwnerWindow(shadowRoot)).toBe(iframeWindow);
  });

  it('falls back to the global window for a detached Document with no defaultView', () => {
    const detachedDocument = document.implementation.createHTMLDocument('detached');
    expect(detachedDocument.defaultView).toBe(null);
    expect(getOwnerDocument(detachedDocument)).toBe(detachedDocument);
    expect(getOwnerWindow(detachedDocument)).toBe(window);
  });
});
