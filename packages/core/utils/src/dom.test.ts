import { afterEach, describe, expect, it } from 'vitest';
import { findVisible, getTabbableCandidates, getTabbableEdges, isHidden } from './dom';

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
