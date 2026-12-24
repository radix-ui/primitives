/**
 * Fork of `aria-hidden`
 *
 * MIT License
 * Copyright (c) 2017 Anton Korzunov
 */

import { act, cleanup, render } from '@testing-library/react';
import * as React from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  hideOthers,
  supportsInert,
  inertOthers,
  suppressOthers,
  notifyExcludedElementMounted,
  notifyExcludedElementUnmounting,
} from './aria-hidden';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('hideOthers', () => {
  const factory = () => {
    const parent = React.createRef() as React.RefObject<HTMLDivElement>;
    const target1 = React.createRef() as React.RefObject<HTMLDivElement>;
    const target2 = React.createRef() as React.RefObject<HTMLDivElement>;
    const targetOutside1 = React.createRef() as React.RefObject<HTMLDivElement>;
    const wrapper = render(
      <div>
        <div ref={parent}>
          <div>hide me 1</div>
          <div ref={target1}>not me 2</div>
          <div>
            <div ref={target2}>not me 3</div>
          </div>
          <div ref={targetOutside1}>hide me 4</div>
          <svg>
            <text>svg</text>
          </svg>
          <div aria-hidden>I am already hidden! 5</div>
        </div>
        <div>dont touch me 6</div>
      </div>,
    );

    const html = () => wrapper.container.innerHTML;

    return {
      base: html(),
      wrapper: {
        html,
      },
      parent,
      target1,
      target2,
      targetOutside1,
    };
  };

  it('hides single', () => {
    const { base, parent, target1, target2, targetOutside1, wrapper } = factory();

    const unhide = hideOthers(new Set([target1.current]), parent.current);
    expect(wrapper.html()).toMatchInlineSnapshot(
      `"<div><div><div data-aria-hidden="true" aria-hidden="true">hide me 1</div><div>not me 2</div><div data-aria-hidden="true" aria-hidden="true"><div>not me 3</div></div><div data-aria-hidden="true" aria-hidden="true">hide me 4</div><svg data-aria-hidden="true" aria-hidden="true"><text>svg</text></svg><div aria-hidden="true" data-aria-hidden="true">I am already hidden! 5</div></div><div>dont touch me 6</div></div>"`,
    );

    expect(getNearestAttribute(target1.current, 'aria-hidden', parent)).toBe(null);
    expect(getNearestAttribute(target2.current, 'aria-hidden', parent)).toBe('true');
    expect(getNearestAttribute(targetOutside1.current, 'aria-hidden', parent)).toBe('true');

    unhide();
    expect(wrapper.html()).toEqual(base);
  });

  it('hides multiple', () => {
    const { base, parent, target1, target2, targetOutside1, wrapper } = factory();

    const unhide = hideOthers(new Set([target1.current, target2.current]), parent.current);
    expect(wrapper.html()).toMatchInlineSnapshot(
      `"<div><div><div data-aria-hidden="true" aria-hidden="true">hide me 1</div><div>not me 2</div><div><div>not me 3</div></div><div data-aria-hidden="true" aria-hidden="true">hide me 4</div><svg data-aria-hidden="true" aria-hidden="true"><text>svg</text></svg><div aria-hidden="true" data-aria-hidden="true">I am already hidden! 5</div></div><div>dont touch me 6</div></div>"`,
    );

    expect(getNearestAttribute(target1.current, 'aria-hidden', parent)).toBe(null);
    expect(getNearestAttribute(target2.current, 'aria-hidden', parent)).toBe(null);
    expect(getNearestAttribute(targetOutside1.current, 'aria-hidden', parent)).toBe('true');

    unhide();
    expect(wrapper.html()).toEqual(base);
  });

  it('hides cross', () => {
    const { base, parent, target1, target2, targetOutside1, wrapper } = factory();

    const unhide1 = hideOthers(new Set([target1.current]), parent.current);
    expect(wrapper.html()).toMatchInlineSnapshot(
      `"<div><div><div data-aria-hidden="true" aria-hidden="true">hide me 1</div><div>not me 2</div><div data-aria-hidden="true" aria-hidden="true"><div>not me 3</div></div><div data-aria-hidden="true" aria-hidden="true">hide me 4</div><svg data-aria-hidden="true" aria-hidden="true"><text>svg</text></svg><div aria-hidden="true" data-aria-hidden="true">I am already hidden! 5</div></div><div>dont touch me 6</div></div>"`,
    );

    expect(getNearestAttribute(target1.current, 'aria-hidden', parent)).toBe(null);
    expect(getNearestAttribute(target2.current, 'aria-hidden', parent)).toBe('true');
    expect(getNearestAttribute(targetOutside1.current, 'aria-hidden', parent)).toBe('true');
    expect(getNearestAttribute(targetOutside1.current, 'data-aria-hidden', parent)).toBe('true');

    const unhide2 = hideOthers(new Set([target2.current]), parent.current);

    expect(getNearestAttribute(target1.current, 'aria-hidden', parent)).toBe('true');
    expect(getNearestAttribute(target2.current, 'aria-hidden', parent)).toBe('true');
    expect(getNearestAttribute(targetOutside1.current, 'aria-hidden', parent)).toBe('true');
    expect(getNearestAttribute(targetOutside1.current, 'data-aria-hidden', parent)).toBe('true');

    expect(wrapper.html()).toMatchInlineSnapshot(
      `"<div><div><div data-aria-hidden="true" aria-hidden="true">hide me 1</div><div data-aria-hidden="true" aria-hidden="true">not me 2</div><div data-aria-hidden="true" aria-hidden="true"><div>not me 3</div></div><div data-aria-hidden="true" aria-hidden="true">hide me 4</div><svg data-aria-hidden="true" aria-hidden="true"><text>svg</text></svg><div aria-hidden="true" data-aria-hidden="true">I am already hidden! 5</div></div><div>dont touch me 6</div></div>"`,
    );
    unhide1();

    expect(getNearestAttribute(target1.current, 'aria-hidden', parent)).toBe('true');
    expect(getNearestAttribute(target2.current, 'aria-hidden', parent)).toBe(null);
    expect(getNearestAttribute(targetOutside1.current, 'aria-hidden', parent)).toBe('true');
    expect(getNearestAttribute(targetOutside1.current, 'data-aria-hidden', parent)).toBe('true');

    expect(wrapper.html()).toMatchInlineSnapshot(
      `"<div><div><div data-aria-hidden="true" aria-hidden="true">hide me 1</div><div data-aria-hidden="true" aria-hidden="true">not me 2</div><div><div>not me 3</div></div><div data-aria-hidden="true" aria-hidden="true">hide me 4</div><svg data-aria-hidden="true" aria-hidden="true"><text>svg</text></svg><div aria-hidden="true" data-aria-hidden="true">I am already hidden! 5</div></div><div>dont touch me 6</div></div>"`,
    );
    unhide2();

    expect(wrapper.html()).toEqual(base);
  });

  it('hides cross markers', () => {
    const { base, parent, target1, target2, targetOutside1, wrapper } = factory();

    const unhide1 = hideOthers(new Set([target1.current]), parent.current, 'marker1');
    expect(getNearestAttribute(targetOutside1.current, 'marker1', parent)).toBe('true');

    const unhide2 = hideOthers(new Set([target2.current]), parent.current, 'marker2');

    expect(getNearestAttribute(targetOutside1.current, 'marker1', parent)).toBe('true');
    expect(getNearestAttribute(targetOutside1.current, 'marker2', parent)).toBe('true');

    unhide1();

    expect(getNearestAttribute(targetOutside1.current, 'marker1', parent)).toBe(null);

    expect(wrapper.html()).toMatchInlineSnapshot(
      `"<div><div><div aria-hidden="true" marker2="true">hide me 1</div><div marker2="true" aria-hidden="true">not me 2</div><div><div>not me 3</div></div><div aria-hidden="true" marker2="true">hide me 4</div><svg aria-hidden="true" marker2="true"><text>svg</text></svg><div aria-hidden="true" marker2="true">I am already hidden! 5</div></div><div>dont touch me 6</div></div>"`,
    );
    unhide2();

    expect(wrapper.html()).toEqual(base);
  });

  it('handles aria-live', () => {
    const wrapper = render(
      <div>
        <div>
          <div id="to-be-hidden">hidden</div>
          <div aria-live="polite">not-hidden life</div>
          <div aria-live="off">hidden life</div>
        </div>
        <div>not-hidden</div>
      </div>,
    );
    const root = wrapper.container;

    const unhide = hideOthers(new Set([root.firstElementChild!.lastElementChild!]), root);

    expect(
      getNearestAttribute(root.querySelector('[aria-live]')!, 'aria-hidden', { current: root }),
    ).toBe(null);
    expect(
      getNearestAttribute(root.querySelector('#to-be-hidden')!, 'aria-hidden', { current: root }),
    ).toBe('true');
    expect(
      getNearestAttribute(root.querySelector('[aria-live="off"]')!, 'aria-hidden', {
        current: root,
      }),
    ).toBe(null);

    expect(wrapper.baseElement.innerHTML).toMatchInlineSnapshot(
      `"<div><div><div><div id="to-be-hidden" data-aria-hidden="true" aria-hidden="true">hidden</div><div aria-live="polite">not-hidden life</div><div aria-live="off">hidden life</div></div><div>not-hidden</div></div></div>"`,
    );

    unhide();
  });

  it('does not hide excluded elements or their ancestors', () => {
    const excludedContainer = React.createRef<HTMLDivElement>();
    const excluded = React.createRef<HTMLDivElement>();
    const sibling = React.createRef<HTMLDivElement>();
    const wrapper = render(
      <div>
        <div ref={excludedContainer}>
          <div ref={sibling}>hidden</div>
          <div ref={excluded} data-radix-aria-hidden-exclude="">
            not hidden
          </div>
        </div>
        <div>target</div>
      </div>,
    );
    const root = wrapper.container;

    const unhide = hideOthers(new Set([root.firstElementChild!.lastElementChild!]), root);

    expect(getNearestAttribute(excluded.current!, 'aria-hidden', { current: root })).toBe(null);
    expect(excludedContainer.current!.hasAttribute('aria-hidden')).toBe(false);
    expect(sibling.current!.getAttribute('aria-hidden')).toBe('true');

    unhide();

    expect(sibling.current!.hasAttribute('aria-hidden')).toBe(false);
  });

  it('does not make excluded elements inert', () => {
    const excluded = React.createRef<HTMLDivElement>();
    const sibling = React.createRef<HTMLDivElement>();
    const wrapper = render(
      <div>
        <div>
          <div ref={sibling}>inert</div>
          <div ref={excluded} data-radix-aria-hidden-exclude="">
            not inert
          </div>
        </div>
        <div>target</div>
      </div>,
    );
    const root = wrapper.container;

    const undo = inertOthers(new Set([root.firstElementChild!.lastElementChild!]), root);

    expect(getNearestAttribute(excluded.current!, 'inert', { current: root })).toBe(null);
    expect(sibling.current!.hasAttribute('inert')).toBe(true);

    undo();

    expect(sibling.current!.hasAttribute('inert')).toBe(false);
  });

  it('handles script', () => {
    const scriptContainer = React.createRef<HTMLDivElement>();
    const wrapper = render(
      <div>
        <div ref={scriptContainer}>
          <div id="to-be-hidden">hidden</div>
        </div>
        <div>not-hidden</div>
      </div>,
    );
    // React warns when rendering `<script>`, so it is inserted directly
    scriptContainer.current!.append(document.createElement('script'));
    const root = wrapper.container;

    const unhide = hideOthers(new Set([root.firstElementChild!.lastElementChild!]), root);

    expect(root.querySelector('script')!.hasAttribute('aria-hidden')).toBe(false);
    expect(root.querySelector('script')!.hasAttribute('data-aria-hidden')).toBe(false);
    expect(scriptContainer.current!.getAttribute('aria-hidden')).toBe('true');
    expect(
      getNearestAttribute(root.querySelector('#to-be-hidden')!, 'aria-hidden', { current: root }),
    ).toBe('true');

    expect(wrapper.baseElement.innerHTML).toMatchInlineSnapshot(
      `"<div><div><div data-aria-hidden="true" aria-hidden="true"><div id="to-be-hidden">hidden</div><script></script></div><div>not-hidden</div></div></div>"`,
    );

    unhide();

    expect(scriptContainer.current!.hasAttribute('aria-hidden')).toBe(false);
  });

  it('handles style', () => {
    const container = React.createRef<HTMLDivElement>();
    const wrapper = render(
      <div>
        <div ref={container}>
          <div id="to-be-hidden">hidden</div>
        </div>
        <div>not-hidden</div>
      </div>,
    );
    container.current!.append(document.createElement('style'));
    const root = wrapper.container;

    const unhide = hideOthers(new Set([root.firstElementChild!.lastElementChild!]), root);

    expect(root.querySelector('style')!.hasAttribute('aria-hidden')).toBe(false);
    expect(root.querySelector('style')!.hasAttribute('data-aria-hidden')).toBe(false);
    expect(container.current!.getAttribute('aria-hidden')).toBe('true');

    expect(wrapper.baseElement.innerHTML).toMatchInlineSnapshot(
      `"<div><div><div data-aria-hidden="true" aria-hidden="true"><div id="to-be-hidden">hidden</div><style></style></div><div>not-hidden</div></div></div>"`,
    );

    unhide();

    expect(container.current!.hasAttribute('aria-hidden')).toBe(false);
  });

  it('handles link', () => {
    const container = React.createRef<HTMLDivElement>();
    const wrapper = render(
      <div>
        <div ref={container}>
          <div id="to-be-hidden">hidden</div>
        </div>
        <div>not-hidden</div>
      </div>,
    );
    // React hoists `<link>` into `<head>`, so it is inserted directly
    container.current!.append(document.createElement('link'));
    const root = wrapper.container;

    const unhide = hideOthers(new Set([root.firstElementChild!.lastElementChild!]), root);

    expect(root.querySelector('link')!.hasAttribute('aria-hidden')).toBe(false);
    expect(root.querySelector('link')!.hasAttribute('data-aria-hidden')).toBe(false);
    expect(container.current!.getAttribute('aria-hidden')).toBe('true');

    expect(wrapper.baseElement.innerHTML).toMatchInlineSnapshot(
      `"<div><div><div data-aria-hidden="true" aria-hidden="true"><div id="to-be-hidden">hidden</div><link></div><div>not-hidden</div></div></div>"`,
    );

    unhide();

    expect(container.current!.hasAttribute('aria-hidden')).toBe(false);
  });

  it('handles meta', () => {
    const container = React.createRef<HTMLDivElement>();
    const wrapper = render(
      <div>
        <div ref={container}>
          <div id="to-be-hidden">hidden</div>
        </div>
        <div>not-hidden</div>
      </div>,
    );
    // React hoists `<meta>` into `<head>`, so it is inserted directly
    container.current!.append(document.createElement('meta'));
    const root = wrapper.container;

    const unhide = hideOthers(new Set([root.firstElementChild!.lastElementChild!]), root);

    expect(root.querySelector('meta')!.hasAttribute('aria-hidden')).toBe(false);
    expect(root.querySelector('meta')!.hasAttribute('data-aria-hidden')).toBe(false);
    expect(container.current!.getAttribute('aria-hidden')).toBe('true');

    expect(wrapper.baseElement.innerHTML).toMatchInlineSnapshot(
      `"<div><div><div data-aria-hidden="true" aria-hidden="true"><div id="to-be-hidden">hidden</div><meta></div><div>not-hidden</div></div></div>"`,
    );

    unhide();

    expect(container.current!.hasAttribute('aria-hidden')).toBe(false);
  });

  it('handles template', () => {
    const container = React.createRef<HTMLDivElement>();
    const wrapper = render(
      <div>
        <div ref={container}>
          <div id="to-be-hidden">hidden</div>
        </div>
        <div>not-hidden</div>
      </div>,
    );
    container.current!.append(document.createElement('template'));
    const root = wrapper.container;

    const unhide = hideOthers(new Set([root.firstElementChild!.lastElementChild!]), root);

    expect(root.querySelector('template')!.hasAttribute('aria-hidden')).toBe(false);
    expect(root.querySelector('template')!.hasAttribute('data-aria-hidden')).toBe(false);
    expect(container.current!.getAttribute('aria-hidden')).toBe('true');

    expect(wrapper.baseElement.innerHTML).toMatchInlineSnapshot(
      `"<div><div><div data-aria-hidden="true" aria-hidden="true"><div id="to-be-hidden">hidden</div><template></template></div><div>not-hidden</div></div></div>"`,
    );

    unhide();

    expect(container.current!.hasAttribute('aria-hidden')).toBe(false);
  });

  it('handles noscript', () => {
    const container = React.createRef<HTMLDivElement>();
    const wrapper = render(
      <div>
        <div ref={container}>
          <div id="to-be-hidden">hidden</div>
        </div>
        <div>not-hidden</div>
      </div>,
    );
    container.current!.append(document.createElement('noscript'));
    const root = wrapper.container;

    const unhide = hideOthers(new Set([root.firstElementChild!.lastElementChild!]), root);

    expect(root.querySelector('noscript')!.hasAttribute('aria-hidden')).toBe(false);
    expect(root.querySelector('noscript')!.hasAttribute('data-aria-hidden')).toBe(false);
    expect(container.current!.getAttribute('aria-hidden')).toBe('true');

    expect(wrapper.baseElement.innerHTML).toMatchInlineSnapshot(
      `"<div><div><div data-aria-hidden="true" aria-hidden="true"><div id="to-be-hidden">hidden</div><noscript></noscript></div><div>not-hidden</div></div></div>"`,
    );

    unhide();

    expect(container.current!.hasAttribute('aria-hidden')).toBe(false);
  });

  it('does not skip svg title elements', () => {
    const wrapper = render(
      <div>
        <svg>
          <title>icon</title>
          <circle />
        </svg>
        <div>not-hidden</div>
      </div>,
    );
    const root = wrapper.container;

    const unhide = hideOthers(new Set([root.querySelector('circle')!]), root);

    expect(root.querySelector('title')!.getAttribute('aria-hidden')).toBe('true');

    unhide();
  });

  it('does not mark script siblings of hidden elements', () => {
    const wrapper = render(
      <div>
        <div id="to-be-hidden">hidden</div>
        <div>not-hidden</div>
      </div>,
    );
    // React warns when rendering `<script>`, so it is inserted directly
    wrapper.container.firstElementChild!.append(document.createElement('script'));
    const root = wrapper.container;

    const unhide = hideOthers(new Set([root.firstElementChild!.children[1]!]), root);

    expect(root.querySelector('script')!.hasAttribute('aria-hidden')).toBe(false);
    expect(root.querySelector('script')!.hasAttribute('data-aria-hidden')).toBe(false);
    expect(root.querySelector('#to-be-hidden')!.getAttribute('aria-hidden')).toBe('true');

    expect(wrapper.baseElement.innerHTML).toMatchInlineSnapshot(
      `"<div><div><div id="to-be-hidden" data-aria-hidden="true" aria-hidden="true">hidden</div><div>not-hidden</div><script></script></div></div>"`,
    );

    unhide();
  });
});

describe('inert', () => {
  it('supports in jsdom', () => {
    // not yet
    expect(supportsInert()).toBeFalsy();
  });

  it('inertOthers', () => {
    const wrapper = render(
      <div>
        <div>
          <div id="to-be-hidden">hidden</div>
        </div>
        <div id="not-to-be-hidden">not-hidden</div>
      </div>,
    );
    const root = wrapper.container;

    const unhide = inertOthers(new Set([root.firstElementChild!.lastElementChild!]), root);

    expect(
      getNearestAttribute(root.querySelector('#to-be-hidden')!, 'inert', { current: root }),
    ).toBe('true');
    expect(
      getNearestAttribute(root.querySelector('#not-to-be-hidden')!, 'inert', { current: root }),
    ).toBe(null);

    expect(wrapper.baseElement.innerHTML).toMatchInlineSnapshot(
      `"<div><div><div data-inert-ed="true" inert="true"><div id="to-be-hidden">hidden</div></div><div id="not-to-be-hidden">not-hidden</div></div></div>"`,
    );

    unhide();
  });

  it('preserves inert="false" since it is still inert', () => {
    const wrapper = render(
      <div>
        <div id="already-inert">already inert</div>
        <div id="not-to-be-hidden">not-hidden</div>
      </div>,
    );
    const root = wrapper.container;
    const alreadyInert = root.querySelector('#already-inert')!;

    alreadyInert.setAttribute('inert', 'false');

    const unhide = inertOthers(new Set([root.querySelector('#not-to-be-hidden')!]), root);

    expect(alreadyInert.getAttribute('inert')).toBe('false');
    expect(alreadyInert.getAttribute('data-inert-ed')).toBe('true');

    unhide();

    expect(alreadyInert.getAttribute('inert')).toBe('false');
    expect(alreadyInert.hasAttribute('data-inert-ed')).toBe(false);
  });
});

describe('suppressOthers', () => {
  describe('shadow dom', () => {
    it('Understand the host location', () => {
      function App() {
        return (
          <div className="App">
            <input id="input" />
            <input id="another-input" />
          </div>
        );
      }

      class WebComp extends HTMLElement {
        root: ShadowRoot;
        reactRoot: Root;
        getTarget() {
          return this.root.querySelector<HTMLInputElement>('#input')!;
        }
        getAnotherTarget() {
          return this.root.querySelector<HTMLInputElement>('#another-input')!;
        }
        constructor() {
          super();

          // attach to the Shadow DOM
          this.root = this.attachShadow({ mode: 'closed' });
          this.reactRoot = createRoot(this.root);
          act(() => this.reactRoot.render(<App />));
        }
      }

      if (!window.customElements.get('web-comp')) {
        window.customElements.define('web-comp', WebComp);
      }

      const webComp = document.createElement('web-comp') as WebComp;
      document.body.innerHTML = '<div id="test"></div>';
      document.body.appendChild(webComp);

      const unsuppressBody = suppressOthers(new Set([webComp.getTarget()]), document.body);
      expect(webComp.getAttribute('aria-hidden')).toBeFalsy();

      expect(document.body.innerHTML).toMatchInlineSnapshot(
        `"<div id="test" data-suppressed="true" aria-hidden="true"></div><web-comp></web-comp>"`,
      );

      expect(webComp.root.innerHTML).toMatchInlineSnapshot(
        `"<div class="App"><input id="input"><input id="another-input" data-suppressed="true" aria-hidden="true"></div>"`,
      );

      const unsuppressShadowRoot = suppressOthers(new Set([webComp.getTarget()]), webComp.root);
      expect(webComp.getTarget().getAttribute('aria-hidden')).toBeFalsy();
      expect(webComp.getAnotherTarget().getAttribute('aria-hidden')).not.toBeFalsy();

      unsuppressShadowRoot();
      unsuppressBody();
      expect(webComp.root.querySelector('[aria-hidden]')).toBe(null);
      document.body.innerHTML = '';

      // assert error
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      const unsuppressDetached = suppressOthers(new Set([webComp.getTarget()]), document.body);

      expect(error).toHaveBeenCalledWith(
        'aria-hidden',
        webComp.getTarget(),
        expect.any(String),
        document.body,
        expect.any(String),
      );

      unsuppressDetached();
      act(() => webComp.reactRoot.unmount());
    });
  });
});

describe('excluded elements that mount or unmount while others are hidden', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('stops hiding the ancestors of an excluded element that mounts later', async () => {
    const app = document.createElement('div');
    const appContent = document.createElement('div');
    const modal = document.createElement('div');
    app.append(appContent);
    document.body.append(app, modal);

    const undo = hideOthers(new Set([modal]), document.body);
    expect(app.getAttribute('aria-hidden')).toBe('true');

    const excluded = document.createElement('div');
    excluded.setAttribute('data-radix-aria-hidden-exclude', '');
    app.append(excluded);
    notifyExcludedElementMounted(excluded);
    await Promise.resolve();

    expect(getNearestAttribute(excluded, 'aria-hidden', document.body)).toBe(null);
    expect(appContent.getAttribute('aria-hidden')).toBe('true');

    undo();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(document.body.querySelector('[data-aria-hidden]')).toBe(null);
  });

  it('stops making the ancestors of an excluded element that mounts later inert', async () => {
    const app = document.createElement('div');
    const appContent = document.createElement('div');
    const modal = document.createElement('div');
    app.append(appContent);
    document.body.append(app, modal);

    const undo = inertOthers(new Set([modal]), document.body);
    expect(app.hasAttribute('inert')).toBe(true);

    const excluded = document.createElement('div');
    excluded.setAttribute('data-radix-aria-hidden-exclude', '');
    app.append(excluded);
    notifyExcludedElementMounted(excluded);
    await Promise.resolve();

    expect(getNearestAttribute(excluded, 'inert', document.body)).toBe(null);
    expect(appContent.hasAttribute('inert')).toBe(true);

    undo();

    expect(document.body.querySelector('[inert]')).toBe(null);
  });

  it('hides the ancestors of an excluded element again after it unmounts', async () => {
    const app = document.createElement('div');
    const appContent = document.createElement('div');
    const excluded = document.createElement('div');
    excluded.setAttribute('data-radix-aria-hidden-exclude', '');
    const modal = document.createElement('div');
    app.append(appContent, excluded);
    document.body.append(app, modal);

    const undo = hideOthers(new Set([modal]), document.body);
    expect(app.hasAttribute('aria-hidden')).toBe(false);
    expect(appContent.getAttribute('aria-hidden')).toBe('true');

    notifyExcludedElementUnmounting(excluded);
    excluded.remove();
    await Promise.resolve();

    expect(app.getAttribute('aria-hidden')).toBe('true');
    expect(appContent.hasAttribute('aria-hidden')).toBe(false);

    undo();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(document.body.querySelector('[data-aria-hidden]')).toBe(null);
  });

  it('keeps ancestors visible while another excluded element still needs them', async () => {
    const app = document.createElement('div');
    const appContent = document.createElement('div');
    const firstExcluded = document.createElement('div');
    firstExcluded.setAttribute('data-radix-aria-hidden-exclude', '');
    const secondExcluded = document.createElement('div');
    secondExcluded.setAttribute('data-radix-aria-hidden-exclude', '');
    const modal = document.createElement('div');
    app.append(appContent, firstExcluded, secondExcluded);
    document.body.append(app, modal);

    const undo = hideOthers(new Set([modal]), document.body);

    notifyExcludedElementUnmounting(firstExcluded);
    firstExcluded.remove();
    await Promise.resolve();

    expect(app.hasAttribute('aria-hidden')).toBe(false);
    expect(getNearestAttribute(secondExcluded, 'aria-hidden', document.body)).toBe(null);
    expect(appContent.getAttribute('aria-hidden')).toBe('true');

    undo();
  });

  it('keeps ancestors visible when an excluded element mounts beside one that later unmounts', async () => {
    const app = document.createElement('div');
    const appContent = document.createElement('div');
    const firstExcluded = document.createElement('div');
    firstExcluded.setAttribute('data-radix-aria-hidden-exclude', '');
    const modal = document.createElement('div');
    app.append(appContent, firstExcluded);
    document.body.append(app, modal);

    const undo = hideOthers(new Set([modal]), document.body);

    const secondExcluded = document.createElement('div');
    secondExcluded.setAttribute('data-radix-aria-hidden-exclude', '');
    app.append(secondExcluded);
    notifyExcludedElementMounted(secondExcluded);

    notifyExcludedElementUnmounting(firstExcluded);
    firstExcluded.remove();
    await Promise.resolve();

    expect(app.hasAttribute('aria-hidden')).toBe(false);
    expect(getNearestAttribute(secondExcluded, 'aria-hidden', document.body)).toBe(null);
    expect(appContent.getAttribute('aria-hidden')).toBe('true');

    notifyExcludedElementUnmounting(secondExcluded);
    secondExcluded.remove();
    await Promise.resolve();

    expect(app.getAttribute('aria-hidden')).toBe('true');

    undo();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(document.body.querySelector('[data-aria-hidden]')).toBe(null);
  });

  it('keeps ancestors visible when an excluded element is replaced before its unmount refresh runs', async () => {
    const app = document.createElement('div');
    const appContent = document.createElement('div');
    const firstExcluded = document.createElement('div');
    firstExcluded.setAttribute('data-radix-aria-hidden-exclude', '');
    const modal = document.createElement('div');
    app.append(appContent, firstExcluded);
    document.body.append(app, modal);

    const undo = hideOthers(new Set([modal]), document.body);

    notifyExcludedElementUnmounting(firstExcluded);
    firstExcluded.remove();
    const secondExcluded = document.createElement('div');
    secondExcluded.setAttribute('data-radix-aria-hidden-exclude', '');
    app.append(secondExcluded);
    notifyExcludedElementMounted(secondExcluded);
    await Promise.resolve();

    expect(app.hasAttribute('aria-hidden')).toBe(false);
    expect(getNearestAttribute(secondExcluded, 'aria-hidden', document.body)).toBe(null);
    expect(appContent.getAttribute('aria-hidden')).toBe('true');

    notifyExcludedElementUnmounting(secondExcluded);
    secondExcluded.remove();
    await Promise.resolve();

    expect(app.getAttribute('aria-hidden')).toBe('true');

    undo();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(document.body.querySelector('[data-aria-hidden]')).toBe(null);
  });

  it('stops hiding the ancestors of an excluded element that mounts after another unmounted', async () => {
    const app = document.createElement('div');
    const appContent = document.createElement('div');
    const wrapper = document.createElement('div');
    const firstExcluded = document.createElement('div');
    firstExcluded.setAttribute('data-radix-aria-hidden-exclude', '');
    const modal = document.createElement('div');
    wrapper.append(firstExcluded);
    app.append(appContent, wrapper);
    document.body.append(app, modal);

    const undo = hideOthers(new Set([modal]), document.body);

    notifyExcludedElementUnmounting(firstExcluded);
    firstExcluded.remove();
    await Promise.resolve();

    expect(app.getAttribute('aria-hidden')).toBe('true');

    const secondExcluded = document.createElement('div');
    secondExcluded.setAttribute('data-radix-aria-hidden-exclude', '');
    wrapper.append(secondExcluded);
    notifyExcludedElementMounted(secondExcluded);

    expect(getNearestAttribute(secondExcluded, 'aria-hidden', document.body)).toBe(null);
    expect(appContent.getAttribute('aria-hidden')).toBe('true');

    undo();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(document.body.querySelector('[data-aria-hidden]')).toBe(null);
  });

  it('does not hide content added after it ran when an excluded element inside it unmounts', async () => {
    const app = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(app, modal);

    const undo = hideOthers(new Set([modal]), document.body);

    const laterLayer = document.createElement('div');
    const laterLayerContent = document.createElement('div');
    const excluded = document.createElement('div');
    excluded.setAttribute('data-radix-aria-hidden-exclude', '');
    laterLayer.append(laterLayerContent, excluded);
    document.body.append(laterLayer);
    notifyExcludedElementMounted(excluded);

    notifyExcludedElementUnmounting(excluded);
    excluded.remove();
    await Promise.resolve();

    expect(laterLayer.hasAttribute('aria-hidden')).toBe(false);
    expect(laterLayerContent.hasAttribute('aria-hidden')).toBe(false);
    expect(app.getAttribute('aria-hidden')).toBe('true');

    undo();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(document.body.querySelector('[data-aria-hidden]')).toBe(null);
  });

  it('does not hide a wrapper added after it ran under a kept ancestor', async () => {
    const app = document.createElement('div');
    const modal = document.createElement('div');
    app.append(modal);
    document.body.append(app);

    const undo = hideOthers(new Set([modal]), document.body);

    const wrapper = document.createElement('div');
    const sibling = document.createElement('div');
    const excluded = document.createElement('div');
    excluded.setAttribute('data-radix-aria-hidden-exclude', '');
    wrapper.append(sibling, excluded);
    app.append(wrapper);
    notifyExcludedElementMounted(excluded);

    notifyExcludedElementUnmounting(excluded);
    excluded.remove();
    await Promise.resolve();

    expect(getNearestAttribute(sibling, 'aria-hidden', document.body)).toBe(null);

    undo();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
  });

  it('does not hide anything when undone before an unmount refresh runs', async () => {
    const app = document.createElement('div');
    const excluded = document.createElement('div');
    excluded.setAttribute('data-radix-aria-hidden-exclude', '');
    const modal = document.createElement('div');
    app.append(excluded);
    document.body.append(app, modal);

    const undo = hideOthers(new Set([modal]), document.body);

    notifyExcludedElementUnmounting(excluded);
    excluded.remove();
    undo();
    await Promise.resolve();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(document.body.querySelector('[data-aria-hidden]')).toBe(null);
  });

  it('stops hiding a late excluded element when multiple layers are hiding others', async () => {
    const app = document.createElement('div');
    const firstModal = document.createElement('div');
    const secondModal = document.createElement('div');
    document.body.append(app, firstModal, secondModal);

    const undoFirst = hideOthers(new Set([firstModal]), document.body);
    const undoSecond = hideOthers(new Set([secondModal]), document.body);

    const excluded = document.createElement('div');
    excluded.setAttribute('data-radix-aria-hidden-exclude', '');
    app.append(excluded);
    notifyExcludedElementMounted(excluded);
    await Promise.resolve();

    expect(getNearestAttribute(excluded, 'aria-hidden', document.body)).toBe(null);
    expect(firstModal.getAttribute('aria-hidden')).toBe('true');

    undoSecond();
    undoFirst();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(document.body.querySelector('[data-aria-hidden]')).toBe(null);
  });

  it('ignores excluded elements that mount outside hidden subtrees', async () => {
    const app = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(app, modal);

    const undo = hideOthers(new Set([modal]), document.body);
    const querySelectorAll = vi.spyOn(document.body, 'querySelectorAll');

    const excluded = document.createElement('div');
    excluded.setAttribute('data-radix-aria-hidden-exclude', '');
    modal.append(excluded);
    notifyExcludedElementMounted(excluded);
    await Promise.resolve();

    expect(querySelectorAll).not.toHaveBeenCalled();
    expect(app.getAttribute('aria-hidden')).toBe('true');

    undo();
  });

  it('does not touch hidden nodes outside the subtree of an excluded element that mounts later', async () => {
    const app = document.createElement('div');
    const sidebar = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(app, sidebar, modal);

    const undo = hideOthers(new Set([modal]), document.body);
    const setAttribute = vi.spyOn(sidebar, 'setAttribute');
    const removeAttribute = vi.spyOn(sidebar, 'removeAttribute');

    const excluded = document.createElement('div');
    excluded.setAttribute('data-radix-aria-hidden-exclude', '');
    app.append(excluded);
    notifyExcludedElementMounted(excluded);
    await Promise.resolve();

    expect(getNearestAttribute(excluded, 'aria-hidden', document.body)).toBe(null);
    expect(sidebar.getAttribute('aria-hidden')).toBe('true');
    expect(setAttribute).not.toHaveBeenCalled();
    expect(removeAttribute).not.toHaveBeenCalled();

    undo();
  });

  it('does not touch hidden nodes outside the subtree of an excluded element that unmounts', async () => {
    const app = document.createElement('div');
    const excluded = document.createElement('div');
    excluded.setAttribute('data-radix-aria-hidden-exclude', '');
    const sidebar = document.createElement('div');
    const modal = document.createElement('div');
    app.append(excluded);
    document.body.append(app, sidebar, modal);

    const undo = hideOthers(new Set([modal]), document.body);
    const setAttribute = vi.spyOn(sidebar, 'setAttribute');
    const removeAttribute = vi.spyOn(sidebar, 'removeAttribute');

    notifyExcludedElementUnmounting(excluded);
    excluded.remove();
    await Promise.resolve();

    expect(app.getAttribute('aria-hidden')).toBe('true');
    expect(sidebar.getAttribute('aria-hidden')).toBe('true');
    expect(setAttribute).not.toHaveBeenCalled();
    expect(removeAttribute).not.toHaveBeenCalled();

    undo();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(document.body.querySelector('[data-aria-hidden]')).toBe(null);
  });

  it('hides the remaining ancestors when an excluded element unmounts along with its wrapper', async () => {
    const app = document.createElement('div');
    const appContent = document.createElement('div');
    const wrapper = document.createElement('div');
    const excluded = document.createElement('div');
    excluded.setAttribute('data-radix-aria-hidden-exclude', '');
    const modal = document.createElement('div');
    wrapper.append(excluded);
    app.append(appContent, wrapper);
    document.body.append(app, modal);

    const undo = hideOthers(new Set([modal]), document.body);
    expect(app.hasAttribute('aria-hidden')).toBe(false);

    notifyExcludedElementUnmounting(excluded);
    wrapper.remove();
    await Promise.resolve();

    expect(app.getAttribute('aria-hidden')).toBe('true');
    expect(appContent.hasAttribute('aria-hidden')).toBe(false);
    expect(wrapper.hasAttribute('aria-hidden')).toBe(false);

    undo();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(document.body.querySelector('[data-aria-hidden]')).toBe(null);
  });

  it('keeps an excluded element visible when it unmounts and remounts in place', async () => {
    const app = document.createElement('div');
    const appContent = document.createElement('div');
    const excluded = document.createElement('div');
    excluded.setAttribute('data-radix-aria-hidden-exclude', '');
    const modal = document.createElement('div');
    app.append(appContent, excluded);
    document.body.append(app, modal);

    const undo = hideOthers(new Set([modal]), document.body);

    notifyExcludedElementUnmounting(excluded);
    notifyExcludedElementMounted(excluded);
    await Promise.resolve();

    expect(getNearestAttribute(excluded, 'aria-hidden', document.body)).toBe(null);
    expect(appContent.getAttribute('aria-hidden')).toBe('true');

    notifyExcludedElementUnmounting(excluded);
    excluded.remove();
    await Promise.resolve();

    expect(app.getAttribute('aria-hidden')).toBe('true');

    undo();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(document.body.querySelector('[data-aria-hidden]')).toBe(null);
  });

  it('preserves pre-existing aria-hidden attributes after an excluded element mounts and unmounts', async () => {
    const app = document.createElement('div');
    const appContent = document.createElement('div');
    appContent.setAttribute('aria-hidden', 'true');
    const modal = document.createElement('div');
    app.append(appContent);
    document.body.append(app, modal);

    const undo = hideOthers(new Set([modal]), document.body);

    const excluded = document.createElement('div');
    excluded.setAttribute('data-radix-aria-hidden-exclude', '');
    app.append(excluded);
    notifyExcludedElementMounted(excluded);

    expect(appContent.getAttribute('aria-hidden')).toBe('true');

    notifyExcludedElementUnmounting(excluded);
    excluded.remove();
    await Promise.resolve();

    undo();

    expect(appContent.getAttribute('aria-hidden')).toBe('true');
    expect(app.hasAttribute('aria-hidden')).toBe(false);
    expect(document.body.querySelector('[data-aria-hidden]')).toBe(null);
  });
});

describe('forms with controls that shadow DOM properties', () => {
  const SHADOWED_PROPERTIES = [
    'children',
    'firstElementChild',
    'nextElementSibling',
    'parentNode',
    'parentElement',
    'localName',
    'nodeType',
    'getAttribute',
    'setAttribute',
    'removeAttribute',
    'contains',
    'isConnected',
    'host',
    'querySelectorAll',
    'getElementsByTagName',
    'addEventListener',
    'removeEventListener',
    'dispatchEvent',
  ];

  // Browsers let a form's controls replace its built-in properties (eg.
  // `<input name="children">` replaces `form.children`), but jsdom does not
  function shadowFormProperty(form: HTMLFormElement, name: string) {
    const control = form.querySelector(`[name="${name}"]`)!;
    Object.defineProperty(form, name, { configurable: true, value: control });
  }

  function getHiddenIds(root: ParentNode = document.body) {
    return Array.from(root.querySelectorAll('[aria-hidden]'), (element) => element.id);
  }

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it.each(SHADOWED_PROPERTIES)(
    'hides the other content of a kept form with a control named "%s"',
    (name) => {
      document.body.innerHTML = `
        <div id="app">
          <form id="form">
            <input id="control" name="${name}">
            <div id="live" aria-live="polite"></div>
            <div id="inside-form"></div>
          </form>
          <div id="after-form"></div>
        </div>
        <div id="modal"></div>
      `;
      shadowFormProperty(document.querySelector('form')!, name);

      const undo = hideOthers(new Set([document.getElementById('modal')!]), document.body);

      expect(getHiddenIds()).toEqual(['control', 'inside-form', 'after-form']);

      undo();

      expect(getHiddenIds()).toEqual([]);
    },
  );

  it.each(SHADOWED_PROPERTIES)('hides and restores a form with a control named "%s"', (name) => {
    document.body.innerHTML = `
      <div id="app">
        <form id="form">
          <input id="control" name="${name}">
        </form>
        <div id="after-form"></div>
        <div id="live" aria-live="polite"></div>
      </div>
      <div id="modal"></div>
    `;
    shadowFormProperty(document.querySelector('form')!, name);

    const undo = hideOthers(new Set([document.getElementById('modal')!]), document.body);

    expect(getHiddenIds()).toEqual(['form', 'after-form']);
    expect(document.querySelectorAll('[data-aria-hidden]')).toHaveLength(2);

    undo();

    expect(getHiddenIds()).toEqual([]);
    expect(document.querySelectorAll('[data-aria-hidden]')).toHaveLength(0);
  });

  it.each(SHADOWED_PROPERTIES)(
    'tracks excluded elements that mount and unmount inside a form with a control named "%s"',
    async (name) => {
      document.body.innerHTML = `
        <div id="app">
          <form id="form">
            <input id="control" name="${name}">
            <div id="form-content"></div>
          </form>
        </div>
        <div id="modal"></div>
      `;
      const form = document.querySelector('form')!;
      shadowFormProperty(form, name);

      const undo = hideOthers(new Set([document.getElementById('modal')!]), document.body);

      expect(getHiddenIds()).toEqual(['app']);

      const excluded = document.createElement('div');
      excluded.id = 'excluded';
      excluded.setAttribute('data-radix-aria-hidden-exclude', '');
      form.append(excluded);
      notifyExcludedElementMounted(excluded);

      expect(getHiddenIds()).toEqual(['control', 'form-content']);

      notifyExcludedElementUnmounting(excluded);
      excluded.remove();
      await Promise.resolve();

      expect(getHiddenIds()).toEqual(['app']);

      undo();

      expect(getHiddenIds()).toEqual([]);
    },
  );

  it.each(SHADOWED_PROPERTIES)(
    'keeps the shadow host of a target inside a form with a control named "%s"',
    (name) => {
      document.body.innerHTML = '<div id="sibling"></div><div id="host"></div>';
      const shadowRoot = document.getElementById('host')!.attachShadow({ mode: 'open' });
      shadowRoot.innerHTML = `
        <form id="form">
          <input id="control" name="${name}">
          <div id="target"></div>
        </form>
      `;
      shadowFormProperty(shadowRoot.querySelector('form')!, name);
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});

      const undo = hideOthers(new Set([shadowRoot.getElementById('target')!]), document.body);

      expect(getHiddenIds()).toEqual(['sibling']);
      expect(error).not.toHaveBeenCalled();

      undo();

      expect(getHiddenIds()).toEqual([]);
    },
  );

  it.each(SHADOWED_PROPERTIES)(
    'hides others inside a form root with a control named "%s"',
    async (name) => {
      document.body.innerHTML = `
        <form id="form">
          <input id="control" name="${name}">
          <div id="live" aria-live="polite"></div>
          <div id="sibling"></div>
          <div id="target"></div>
        </form>
      `;
      const form = document.querySelector('form')!;
      shadowFormProperty(form, name);

      const undo = hideOthers(new Set([document.getElementById('target')!]), form);

      expect(getHiddenIds()).toEqual(['control', 'sibling']);

      const excluded = document.createElement('div');
      excluded.id = 'excluded';
      excluded.setAttribute('data-radix-aria-hidden-exclude', '');
      document.getElementById('sibling')!.append(excluded);
      notifyExcludedElementMounted(excluded);

      expect(getHiddenIds()).toEqual(['control']);

      notifyExcludedElementUnmounting(excluded);
      excluded.remove();
      await Promise.resolve();

      expect(getHiddenIds()).toEqual(['control', 'sibling']);

      undo();

      expect(getHiddenIds()).toEqual([]);
    },
  );

  it.each(SHADOWED_PROPERTIES)(
    'tracks an excluded form with a control named "%s" that mounts and unmounts',
    async (name) => {
      document.body.innerHTML = `
        <div id="app">
          <div id="app-content"></div>
        </div>
        <div id="modal"></div>
      `;

      const undo = hideOthers(new Set([document.getElementById('modal')!]), document.body);

      expect(getHiddenIds()).toEqual(['app']);

      const form = document.createElement('form');
      form.id = 'form';
      form.setAttribute('data-radix-aria-hidden-exclude', '');
      form.innerHTML = `<input id="control" name="${name}">`;
      document.getElementById('app')!.append(form);
      shadowFormProperty(form, name);
      notifyExcludedElementMounted(form);

      expect(getHiddenIds()).toEqual(['app-content']);

      notifyExcludedElementUnmounting(form);
      form.remove();
      await Promise.resolve();

      expect(getHiddenIds()).toEqual(['app']);

      undo();

      expect(getHiddenIds()).toEqual([]);
    },
  );
});

describe('elements kept after others are hidden', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('stops hiding the ancestors of a kept element added later', () => {
    const host = document.createElement('div');
    const hostContent = document.createElement('div');
    const modal = document.createElement('div');
    host.append(hostContent);
    document.body.append(host, modal);

    const hidden = hideOthers(new Set([modal]), document.body);
    expect(host.getAttribute('aria-hidden')).toBe('true');

    const kept = document.createElement('div');
    host.append(kept);
    hidden.keep(kept);

    expect(getNearestAttribute(kept, 'aria-hidden', document.body)).toBe(null);
    expect(hostContent.getAttribute('aria-hidden')).toBe('true');

    hidden();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(document.body.querySelector('[data-aria-hidden]')).toBe(null);
  });

  it('hides the ancestors of a kept element again once it is released and removed', async () => {
    const host = document.createElement('div');
    const hostContent = document.createElement('div');
    const modal = document.createElement('div');
    host.append(hostContent);
    document.body.append(host, modal);

    const hidden = hideOthers(new Set([modal]), document.body);
    const kept = document.createElement('div');
    host.append(kept);
    const release = hidden.keep(kept);

    release();
    kept.remove();
    await Promise.resolve();

    expect(host.getAttribute('aria-hidden')).toBe('true');
    expect(hostContent.hasAttribute('aria-hidden')).toBe(false);

    hidden();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
  });

  it('only stops hiding a kept element for the call that keeps it', () => {
    const host = document.createElement('div');
    const firstModal = document.createElement('div');
    const secondModal = document.createElement('div');
    document.body.append(host, firstModal, secondModal);

    const firstHidden = hideOthers(new Set([firstModal]), document.body);
    const secondHidden = hideOthers(new Set([secondModal]), document.body);
    const kept = document.createElement('div');
    host.append(kept);
    firstHidden.keep(kept);

    expect(host.getAttribute('aria-hidden')).toBe('true');

    secondHidden();

    expect(getNearestAttribute(kept, 'aria-hidden', document.body)).toBe(null);

    firstHidden();
  });

  it('does nothing when keeping an element after being undone', () => {
    const host = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(host, modal);

    const hidden = hideOthers(new Set([modal]), document.body);
    hidden();

    const kept = document.createElement('div');
    host.append(kept);
    hidden.keep(kept)();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
  });

  // Regression tests for https://github.com/radix-ui/primitives/issues/4390
  it('stops hiding the shadow host of a kept element added later inside its shadow root', () => {
    const host = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(host, modal);
    const shadowRoot = host.attachShadow({ mode: 'open' });

    const hidden = hideOthers(new Set([modal]), document.body);
    expect(host.getAttribute('aria-hidden')).toBe('true');

    const kept = document.createElement('div');
    shadowRoot.append(kept);
    hidden.keep(kept);

    expect(host.hasAttribute('aria-hidden')).toBe(false);

    hidden();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(document.body.querySelector('[data-aria-hidden]')).toBe(null);
  });

  it('hides the shadow host again once a kept element inside its shadow root is released and removed', async () => {
    const host = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(host, modal);
    const shadowRoot = host.attachShadow({ mode: 'open' });

    const hidden = hideOthers(new Set([modal]), document.body);
    const kept = document.createElement('div');
    shadowRoot.append(kept);
    const release = hidden.keep(kept);

    release();
    kept.remove();
    await Promise.resolve();

    expect(host.getAttribute('aria-hidden')).toBe('true');

    hidden();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(document.body.querySelector('[data-aria-hidden]')).toBe(null);
  });

  it('keeps the shadow host exposed while another kept element inside its shadow root remains', async () => {
    const host = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(host, modal);
    const shadowRoot = host.attachShadow({ mode: 'open' });

    const hidden = hideOthers(new Set([modal]), document.body);
    const firstKept = document.createElement('div');
    const secondKept = document.createElement('div');
    shadowRoot.append(firstKept, secondKept);
    const releaseFirst = hidden.keep(firstKept);
    const releaseSecond = hidden.keep(secondKept);

    releaseFirst();
    firstKept.remove();
    await Promise.resolve();

    expect(host.hasAttribute('aria-hidden')).toBe(false);

    releaseSecond();
    secondKept.remove();
    await Promise.resolve();

    expect(host.getAttribute('aria-hidden')).toBe('true');

    hidden();
  });

  it('hides the shadow host once a target inside its shadow root is kept, released and removed', async () => {
    const host = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(host, modal);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const target = document.createElement('div');
    shadowRoot.append(target);

    const hidden = hideOthers(new Set([modal, target]), document.body);
    expect(host.hasAttribute('aria-hidden')).toBe(false);

    const release = hidden.keep(target);
    release();
    target.remove();
    await Promise.resolve();

    expect(host.getAttribute('aria-hidden')).toBe('true');

    hidden();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
  });

  it('hides unrelated content inside the shadow root of a target', () => {
    const host = document.createElement('div');
    const outside = document.createElement('div');
    document.body.append(host, outside);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    const unrelated = document.createElement('div');
    const targetContainer = document.createElement('div');
    const target = document.createElement('div');
    const targetContent = document.createElement('div');
    target.append(targetContent);
    targetContainer.append(target);
    shadowRoot.append(style, unrelated, targetContainer);

    const hidden = hideOthers(new Set([target]), document.body);

    expect(outside.getAttribute('aria-hidden')).toBe('true');
    expect(host.hasAttribute('aria-hidden')).toBe(false);
    expect(unrelated.getAttribute('aria-hidden')).toBe('true');
    expect(targetContainer.hasAttribute('aria-hidden')).toBe(false);
    expect(target.hasAttribute('aria-hidden')).toBe(false);
    expect(targetContent.hasAttribute('aria-hidden')).toBe(false);
    expect(style.hasAttribute('aria-hidden')).toBe(false);

    hidden();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(shadowRoot.querySelector('[aria-hidden]')).toBe(null);
    expect(shadowRoot.querySelector('[data-aria-hidden]')).toBe(null);
  });

  it('hides a parent layer inside the same shadow root as a target', () => {
    const host = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(host, modal);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const parentLayer = document.createElement('div');
    const nestedLayer = document.createElement('div');
    shadowRoot.append(parentLayer, nestedLayer);

    const outerHidden = hideOthers(new Set([modal]), document.body);
    outerHidden.keep(parentLayer);
    outerHidden.keep(nestedLayer);
    const innerHidden = hideOthers(new Set([nestedLayer]), document.body);

    expect(parentLayer.getAttribute('aria-hidden')).toBe('true');
    expect(nestedLayer.hasAttribute('aria-hidden')).toBe(false);

    innerHidden();

    expect(parentLayer.hasAttribute('aria-hidden')).toBe(false);
    expect(nestedLayer.hasAttribute('aria-hidden')).toBe(false);

    outerHidden();
  });

  it('keeps the shadow host exposed for a live region once a target inside its shadow root is kept, released and removed', async () => {
    const host = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(host, modal);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const liveRegion = document.createElement('div');
    liveRegion.setAttribute('aria-live', 'polite');
    const unrelated = document.createElement('div');
    const target = document.createElement('div');
    shadowRoot.append(liveRegion, unrelated, target);

    const hidden = hideOthers(new Set([modal, target]), document.body);
    expect(liveRegion.hasAttribute('aria-hidden')).toBe(false);
    expect(unrelated.getAttribute('aria-hidden')).toBe('true');

    const release = hidden.keep(target);
    release();
    target.remove();
    await Promise.resolve();

    expect(host.hasAttribute('aria-hidden')).toBe(false);
    expect(liveRegion.hasAttribute('aria-hidden')).toBe(false);
    expect(unrelated.getAttribute('aria-hidden')).toBe('true');

    hidden();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(shadowRoot.querySelector('[aria-hidden]')).toBe(null);
  });

  it('stops hiding the hidden ancestor of a shadow host whose shadow root gets a kept element', async () => {
    const container = document.createElement('div');
    const containerContent = document.createElement('div');
    const host = document.createElement('div');
    const modal = document.createElement('div');
    container.append(containerContent, host);
    document.body.append(container, modal);
    const shadowRoot = host.attachShadow({ mode: 'open' });

    const hidden = hideOthers(new Set([modal]), document.body);
    expect(container.getAttribute('aria-hidden')).toBe('true');

    const kept = document.createElement('div');
    shadowRoot.append(kept);
    const release = hidden.keep(kept);

    expect(container.hasAttribute('aria-hidden')).toBe(false);
    expect(host.hasAttribute('aria-hidden')).toBe(false);
    expect(containerContent.getAttribute('aria-hidden')).toBe('true');

    release();
    kept.remove();
    await Promise.resolve();

    expect(container.getAttribute('aria-hidden')).toBe('true');
    expect(containerContent.hasAttribute('aria-hidden')).toBe(false);

    hidden();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
  });

  it('keeps hiding unrelated content inside the shadow root of a kept element added later', () => {
    const host = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(host, modal);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    const unrelated = document.createElement('div');
    const portalContainer = document.createElement('div');
    const portalContainerContent = document.createElement('div');
    portalContainer.append(portalContainerContent);
    shadowRoot.append(style, unrelated, portalContainer);

    const hidden = hideOthers(new Set([modal]), document.body);
    const kept = document.createElement('div');
    const keptContent = document.createElement('div');
    kept.append(keptContent);
    portalContainer.append(kept);
    hidden.keep(kept);

    expect(host.hasAttribute('aria-hidden')).toBe(false);
    expect(portalContainer.hasAttribute('aria-hidden')).toBe(false);
    expect(kept.hasAttribute('aria-hidden')).toBe(false);
    expect(keptContent.hasAttribute('aria-hidden')).toBe(false);
    expect(unrelated.getAttribute('aria-hidden')).toBe('true');
    expect(portalContainerContent.getAttribute('aria-hidden')).toBe('true');
    expect(style.hasAttribute('aria-hidden')).toBe(false);

    hidden();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(shadowRoot.querySelector('[aria-hidden]')).toBe(null);
    expect(shadowRoot.querySelector('[data-aria-hidden]')).toBe(null);
  });

  it('restores unrelated content inside the shadow root once a kept element added later is released and removed', async () => {
    const host = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(host, modal);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const unrelated = document.createElement('div');
    shadowRoot.append(unrelated);

    const hidden = hideOthers(new Set([modal]), document.body);
    const kept = document.createElement('div');
    shadowRoot.append(kept);
    const release = hidden.keep(kept);

    release();
    kept.remove();
    await Promise.resolve();

    expect(host.getAttribute('aria-hidden')).toBe('true');
    expect(unrelated.hasAttribute('aria-hidden')).toBe(false);

    hidden();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(shadowRoot.querySelector('[aria-hidden]')).toBe(null);
  });

  it('keeps live regions inside the shadow root of a kept element added later exposed', () => {
    const host = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(host, modal);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const liveRegionContainer = document.createElement('div');
    const liveRegion = document.createElement('div');
    liveRegion.setAttribute('aria-live', 'polite');
    const liveRegionSibling = document.createElement('div');
    liveRegionContainer.append(liveRegion, liveRegionSibling);
    shadowRoot.append(liveRegionContainer);

    const hidden = hideOthers(new Set([modal]), document.body);
    const kept = document.createElement('div');
    shadowRoot.append(kept);
    hidden.keep(kept);

    expect(liveRegionContainer.hasAttribute('aria-hidden')).toBe(false);
    expect(liveRegion.hasAttribute('aria-hidden')).toBe(false);
    expect(liveRegionSibling.getAttribute('aria-hidden')).toBe('true');

    hidden();

    expect(shadowRoot.querySelector('[aria-hidden]')).toBe(null);
  });

  it('keeps the shadow host exposed for a live region once a kept element added later inside its shadow root is released and removed', async () => {
    const host = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(host, modal);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const liveRegion = document.createElement('div');
    liveRegion.setAttribute('aria-live', 'polite');
    const portalContainer = document.createElement('div');
    shadowRoot.append(liveRegion, portalContainer);

    const hidden = hideOthers(new Set([modal]), document.body);
    const kept = document.createElement('div');
    portalContainer.append(kept);
    const release = hidden.keep(kept);

    release();
    kept.remove();
    await Promise.resolve();

    expect(host.hasAttribute('aria-hidden')).toBe(false);
    expect(liveRegion.hasAttribute('aria-hidden')).toBe(false);
    expect(portalContainer.getAttribute('aria-hidden')).toBe('true');

    hidden();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(shadowRoot.querySelector('[aria-hidden]')).toBe(null);
  });

  it('exposes a kept element added inside a part of the shadow root hidden for another kept element', async () => {
    const host = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(host, modal);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const firstContainer = document.createElement('div');
    const secondContainer = document.createElement('div');
    const secondContainerContent = document.createElement('div');
    secondContainer.append(secondContainerContent);
    shadowRoot.append(firstContainer, secondContainer);

    const hidden = hideOthers(new Set([modal]), document.body);
    const firstKept = document.createElement('div');
    firstContainer.append(firstKept);
    const releaseFirst = hidden.keep(firstKept);
    expect(secondContainer.getAttribute('aria-hidden')).toBe('true');

    const secondKept = document.createElement('div');
    secondContainer.append(secondKept);
    const releaseSecond = hidden.keep(secondKept);

    expect(secondContainer.hasAttribute('aria-hidden')).toBe(false);
    expect(secondKept.hasAttribute('aria-hidden')).toBe(false);
    expect(secondContainerContent.getAttribute('aria-hidden')).toBe('true');

    releaseSecond();
    secondKept.remove();
    await Promise.resolve();

    expect(host.hasAttribute('aria-hidden')).toBe(false);
    expect(secondContainer.getAttribute('aria-hidden')).toBe('true');
    expect(secondContainerContent.hasAttribute('aria-hidden')).toBe(false);

    releaseFirst();
    firstKept.remove();
    await Promise.resolve();

    expect(host.getAttribute('aria-hidden')).toBe('true');
    expect(shadowRoot.querySelector('[aria-hidden]')).toBe(null);

    hidden();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(shadowRoot.querySelector('[aria-hidden]')).toBe(null);
  });

  it('does not hide content inside the shadow root of a target when it renders a light DOM target through a slot', () => {
    const host = document.createElement('div');
    const outside = document.createElement('div');
    const slottedTarget = document.createElement('div');
    slottedTarget.slot = 'dialog';
    host.append(slottedTarget);
    document.body.append(host, outside);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = `
      <div id="slot-wrapper"><slot name="dialog"></slot></div>
      <div id="portal-container"></div>
    `;
    const portal = document.createElement('div');
    shadowRoot.getElementById('portal-container')!.append(portal);

    const hidden = hideOthers(new Set([slottedTarget, portal]), document.body);

    expect(outside.getAttribute('aria-hidden')).toBe('true');
    expect(host.hasAttribute('aria-hidden')).toBe(false);
    expect(shadowRoot.querySelector('[aria-hidden]')).toBe(null);

    hidden();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
  });

  it('keeps slots that render light DOM nodes exposed inside the shadow root of a kept element added later', async () => {
    const host = document.createElement('div');
    const modal = document.createElement('div');
    host.append(document.createElement('span'));
    document.body.append(host, modal);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = `
      <div id="slot-wrapper"><slot></slot></div>
      <div id="unrelated"></div>
      <div id="portal-container"></div>
    `;

    const hidden = hideOthers(new Set([modal]), document.body);
    const kept = document.createElement('div');
    shadowRoot.getElementById('portal-container')!.append(kept);
    const release = hidden.keep(kept);

    expect(host.hasAttribute('aria-hidden')).toBe(false);
    expect(shadowRoot.getElementById('slot-wrapper')!.hasAttribute('aria-hidden')).toBe(false);
    expect(shadowRoot.querySelector('slot')!.hasAttribute('aria-hidden')).toBe(false);
    expect(shadowRoot.getElementById('unrelated')!.getAttribute('aria-hidden')).toBe('true');

    release();
    kept.remove();
    await Promise.resolve();

    expect(host.getAttribute('aria-hidden')).toBe('true');
    expect(shadowRoot.querySelector('[aria-hidden]')).toBe(null);

    hidden();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
  });

  it('hides unrelated light DOM children of the shadow host of a target', () => {
    const host = document.createElement('div');
    const main = document.createElement('main');
    const slottedTarget = document.createElement('div');
    slottedTarget.slot = 'dialog';
    host.append(main, slottedTarget);
    document.body.append(host);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = `
      <slot></slot>
      <slot name="dialog"></slot>
      <div id="portal-container"></div>
    `;
    const portal = document.createElement('div');
    shadowRoot.getElementById('portal-container')!.append(portal);

    const hidden = hideOthers(new Set([slottedTarget, portal]), document.body);

    expect(host.hasAttribute('aria-hidden')).toBe(false);
    expect(main.getAttribute('aria-hidden')).toBe('true');
    expect(slottedTarget.hasAttribute('aria-hidden')).toBe(false);
    expect(portal.hasAttribute('aria-hidden')).toBe(false);

    hidden();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
  });

  it('hides unrelated light DOM children of the shadow host of a kept element added later', async () => {
    const host = document.createElement('div');
    const modal = document.createElement('div');
    const main = document.createElement('main');
    host.append(main);
    document.body.append(host, modal);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = `<slot></slot><div id="portal-container"></div>`;

    const hidden = hideOthers(new Set([modal]), document.body);
    const kept = document.createElement('div');
    shadowRoot.getElementById('portal-container')!.append(kept);
    const release = hidden.keep(kept);

    expect(host.hasAttribute('aria-hidden')).toBe(false);
    expect(main.getAttribute('aria-hidden')).toBe('true');

    release();
    kept.remove();
    await Promise.resolve();

    expect(host.getAttribute('aria-hidden')).toBe('true');
    expect(main.hasAttribute('aria-hidden')).toBe(false);

    hidden();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
  });

  it('hides a light DOM child of a shadow host again once a kept element added inside it is released while a target inside the shadow root remains', async () => {
    const host = document.createElement('div');
    const lightContainer = document.createElement('div');
    host.append(lightContainer);
    document.body.append(host);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = `<slot></slot><div id="portal-container"></div>`;
    const portal = document.createElement('div');
    shadowRoot.getElementById('portal-container')!.append(portal);

    const hidden = hideOthers(new Set([portal]), document.body);
    expect(lightContainer.getAttribute('aria-hidden')).toBe('true');

    const kept = document.createElement('div');
    lightContainer.append(kept);
    const release = hidden.keep(kept);

    expect(lightContainer.hasAttribute('aria-hidden')).toBe(false);

    release();
    kept.remove();
    await Promise.resolve();

    expect(host.hasAttribute('aria-hidden')).toBe(false);
    expect(lightContainer.getAttribute('aria-hidden')).toBe('true');

    hidden();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
  });

  it('keeps and releases an element added later when the parent node is a shadow root', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const container = document.createElement('div');
    const containerContent = document.createElement('div');
    container.append(containerContent);
    const modal = document.createElement('div');
    shadowRoot.append(container, modal);

    const hidden = hideOthers(new Set([modal]), shadowRoot);
    expect(container.getAttribute('aria-hidden')).toBe('true');

    const kept = document.createElement('div');
    container.append(kept);
    const release = hidden.keep(kept);

    expect(container.hasAttribute('aria-hidden')).toBe(false);
    expect(containerContent.getAttribute('aria-hidden')).toBe('true');

    release();
    kept.remove();
    await Promise.resolve();

    expect(container.getAttribute('aria-hidden')).toBe('true');
    expect(containerContent.hasAttribute('aria-hidden')).toBe(false);
    expect(host.hasAttribute('aria-hidden')).toBe(false);

    hidden();

    expect(shadowRoot.querySelector('[aria-hidden]')).toBe(null);
  });

  it('keeps a slot that renders light DOM nodes exposed once a kept element inside it is released while the shadow host stays exposed', async () => {
    const host = document.createElement('div');
    const modal = document.createElement('div');
    host.append(document.createElement('span'));
    document.body.append(host, modal);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = `
      <slot><div id="portal-container"></div></slot>
      <div aria-live="polite"></div>
    `;

    const hidden = hideOthers(new Set([modal]), document.body);
    const kept = document.createElement('div');
    shadowRoot.getElementById('portal-container')!.append(kept);
    const release = hidden.keep(kept);

    release();
    kept.remove();
    await Promise.resolve();

    expect(host.hasAttribute('aria-hidden')).toBe(false);
    expect(shadowRoot.querySelector('slot')!.hasAttribute('aria-hidden')).toBe(false);
    expect(shadowRoot.getElementById('portal-container')!.getAttribute('aria-hidden')).toBe('true');

    hidden();

    expect(shadowRoot.querySelector('[aria-hidden]')).toBe(null);
  });

  it('hides slots that render nothing inside the shadow root of a kept element added later', () => {
    const host = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(host, modal);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = `
      <slot name="unused"></slot>
      <div id="unrelated"></div>
      <div id="portal-container"></div>
    `;

    const hidden = hideOthers(new Set([modal]), document.body);
    const kept = document.createElement('div');
    shadowRoot.getElementById('portal-container')!.append(kept);
    hidden.keep(kept);

    expect(host.hasAttribute('aria-hidden')).toBe(false);
    expect(shadowRoot.getElementById('unrelated')!.getAttribute('aria-hidden')).toBe('true');
    expect(shadowRoot.querySelector('slot')!.getAttribute('aria-hidden')).toBe('true');

    hidden();

    expect(shadowRoot.querySelector('[aria-hidden]')).toBe(null);
  });

  it('keeps a slot that renders light DOM nodes exposed once a kept element beside it is released while the shadow host stays exposed', async () => {
    const host = document.createElement('div');
    const modal = document.createElement('div');
    host.append(document.createElement('span'));
    document.body.append(host, modal);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = `
      <div id="wrapper"><slot></slot><div id="portal-container"></div></div>
      <div aria-live="polite"></div>
    `;

    const hidden = hideOthers(new Set([modal]), document.body);
    const kept = document.createElement('div');
    shadowRoot.getElementById('portal-container')!.append(kept);
    const release = hidden.keep(kept);

    release();
    kept.remove();
    await Promise.resolve();

    expect(host.hasAttribute('aria-hidden')).toBe(false);
    expect(shadowRoot.getElementById('wrapper')!.hasAttribute('aria-hidden')).toBe(false);
    expect(shadowRoot.querySelector('slot')!.hasAttribute('aria-hidden')).toBe(false);
    expect(shadowRoot.getElementById('portal-container')!.getAttribute('aria-hidden')).toBe('true');

    hidden();

    expect(shadowRoot.querySelector('[aria-hidden]')).toBe(null);
  });

  it('hides the shadow host again once a kept element added later and the live region inside it are removed', async () => {
    const host = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(host, modal);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const portalContainer = document.createElement('div');
    shadowRoot.append(portalContainer);

    const hidden = hideOthers(new Set([modal]), document.body);
    const kept = document.createElement('div');
    const liveRegion = document.createElement('div');
    liveRegion.setAttribute('aria-live', 'polite');
    kept.append(liveRegion);
    portalContainer.append(kept);
    const release = hidden.keep(kept);
    expect(host.hasAttribute('aria-hidden')).toBe(false);

    release();
    kept.remove();
    await Promise.resolve();

    expect(host.getAttribute('aria-hidden')).toBe('true');

    hidden();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(shadowRoot.querySelector('[aria-hidden]')).toBe(null);
  });

  it('does not hide content inside the shadow root of a host contained by a target', async () => {
    const dialog = document.createElement('div');
    const host = document.createElement('div');
    const outside = document.createElement('div');
    dialog.append(host);
    document.body.append(dialog, outside);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const saveButton = document.createElement('button');
    const portalContainer = document.createElement('div');
    shadowRoot.append(saveButton, portalContainer);
    const portal = document.createElement('div');
    portalContainer.append(portal);

    const hidden = hideOthers(new Set([dialog, portal]), document.body);

    expect(outside.getAttribute('aria-hidden')).toBe('true');
    expect(saveButton.hasAttribute('aria-hidden')).toBe(false);
    expect(portalContainer.hasAttribute('aria-hidden')).toBe(false);

    const release = hidden.keep(portal);
    release();
    portal.remove();
    await Promise.resolve();

    expect(saveButton.hasAttribute('aria-hidden')).toBe(false);
    expect(portalContainer.hasAttribute('aria-hidden')).toBe(false);
    expect(host.hasAttribute('aria-hidden')).toBe(false);

    hidden();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
  });

  it('does not hide content inside the shadow root of a host that is a target', () => {
    const host = document.createElement('div');
    const outside = document.createElement('div');
    document.body.append(host, outside);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const saveButton = document.createElement('button');
    const portal = document.createElement('div');
    shadowRoot.append(saveButton, portal);

    const hidden = hideOthers(new Set([host, portal]), document.body);

    expect(outside.getAttribute('aria-hidden')).toBe('true');
    expect(saveButton.hasAttribute('aria-hidden')).toBe(false);

    hidden();
  });

  it('stops hiding the ancestors inside a shadow root of an excluded element that mounts later', async () => {
    const host = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(host, modal);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const notificationContainer = document.createElement('div');
    const notificationContainerContent = document.createElement('div');
    notificationContainer.append(notificationContainerContent);
    const portal = document.createElement('div');
    shadowRoot.append(notificationContainer, portal);

    const hidden = hideOthers(new Set([modal, portal]), document.body);
    expect(notificationContainer.getAttribute('aria-hidden')).toBe('true');

    const excluded = document.createElement('div');
    excluded.setAttribute('data-radix-aria-hidden-exclude', '');
    notificationContainer.append(excluded);
    notifyExcludedElementMounted(excluded);
    await Promise.resolve();

    expect(notificationContainer.hasAttribute('aria-hidden')).toBe(false);
    expect(excluded.hasAttribute('aria-hidden')).toBe(false);
    expect(notificationContainerContent.getAttribute('aria-hidden')).toBe('true');

    notifyExcludedElementUnmounting(excluded);
    excluded.remove();
    await Promise.resolve();

    expect(notificationContainer.getAttribute('aria-hidden')).toBe('true');
    expect(notificationContainerContent.hasAttribute('aria-hidden')).toBe(false);
    expect(host.hasAttribute('aria-hidden')).toBe(false);

    hidden();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(shadowRoot.querySelector('[aria-hidden]')).toBe(null);
  });
  it('hides unrelated content across nested shadow roots and restores on undo', () => {
    const outerSibling = document.createElement('div');
    const outerHost = document.createElement('div');
    document.body.append(outerSibling, outerHost);

    const outerShadow = outerHost.attachShadow({ mode: 'open' });
    const outerShadowSibling = document.createElement('div');
    const innerHost = document.createElement('div');
    outerShadow.append(outerShadowSibling, innerHost);

    const innerShadow = innerHost.attachShadow({ mode: 'open' });
    const innerShadowSibling = document.createElement('div');
    const target = document.createElement('div');
    innerShadow.append(innerShadowSibling, target);

    const undo = hideOthers(new Set([target]), document.body);

    expect(outerSibling.getAttribute('aria-hidden')).toBe('true');
    expect(outerHost.hasAttribute('aria-hidden')).toBe(false);
    expect(outerShadowSibling.getAttribute('aria-hidden')).toBe('true');
    expect(innerHost.hasAttribute('aria-hidden')).toBe(false);
    expect(innerShadowSibling.getAttribute('aria-hidden')).toBe('true');
    expect(target.hasAttribute('aria-hidden')).toBe(false);

    undo();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(outerShadow.querySelector('[aria-hidden]')).toBe(null);
    expect(innerShadow.querySelector('[aria-hidden]')).toBe(null);
  });

  it('does not hide controls inside a doubly nested shadow host contained by a kept element', () => {
    const dialog = document.createElement('div');
    const outerHost = document.createElement('div');
    dialog.append(outerHost);
    document.body.append(dialog);

    const outerShadow = outerHost.attachShadow({ mode: 'open' });
    const innerHost = document.createElement('div');
    outerShadow.append(innerHost);

    const innerShadow = innerHost.attachShadow({ mode: 'open' });
    const control = document.createElement('button');
    const portalTarget = document.createElement('div');
    innerShadow.append(control, portalTarget);

    const undo = hideOthers(new Set([dialog, portalTarget]), document.body);

    expect(control.hasAttribute('aria-hidden')).toBe(false);
    expect(portalTarget.hasAttribute('aria-hidden')).toBe(false);

    undo();
  });
});

export function getNearestAttribute(
  node: Element,
  name: string,
  parent: React.RefObject<Element> | Element,
) {
  const attr = node.getAttribute(name);

  if (attr) {
    return attr;
  }

  if (
    node === parent ||
    node === (parent as React.RefObject<Element>).current ||
    !node.parentNode
  ) {
    return null;
  }

  return getNearestAttribute(node.parentNode as Element, name, parent);
}
