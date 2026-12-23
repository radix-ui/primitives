import { afterEach, describe, expect, it } from 'vitest';
import {
  findVisible,
  getRootActiveElement,
  getTabbableCandidates,
  getTabbableEdges,
  isHidden,
} from './dom';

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
