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
        `"<div class="App"><input id="input"><input id="another-input"></div>"`,
      );

      const unsuppressShadowRoot = suppressOthers(new Set([webComp.getTarget()]), webComp.root);
      expect(webComp.getTarget().getAttribute('aria-hidden')).toBeFalsy();
      expect(webComp.getAnotherTarget().getAttribute('aria-hidden')).not.toBeFalsy();

      unsuppressShadowRoot();
      unsuppressBody();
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

describe('targets inside a shadow root', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('keeps the shadow host of a link target', () => {
    const host = document.createElement('div');
    const sibling = document.createElement('div');
    document.body.append(host, sibling);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    // Links have a `host` property of their own (eg. "example.com")
    const link = document.createElement('a');
    link.href = 'https://example.com/';
    shadowRoot.append(link);

    const undo = hideOthers(new Set([link]), document.body);

    expect(host.hasAttribute('aria-hidden')).toBe(false);
    expect(sibling.getAttribute('aria-hidden')).toBe('true');

    undo();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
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

// In browsers, a form exposes its controls as properties that take precedence
// over its own DOM properties and methods (eg. `<input name="children">` makes
// `form.children` the input). jsdom does not implement this, so these tests
// define the same properties on the form.
describe('forms with controls named after DOM properties', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('hides the other children of a form with a control named "children"', () => {
    const form = document.createElement('form');
    const sibling = document.createElement('p');
    const control = document.createElement('input');
    control.name = 'children';
    const live = document.createElement('div');
    live.setAttribute('aria-live', 'polite');
    form.append(sibling, control, live);
    Object.defineProperty(form, 'children', { value: control });
    const modal = document.createElement('div');
    document.body.append(form, modal);

    const undo = hideOthers(new Set([modal]), document.body);

    expect(form.hasAttribute('aria-hidden')).toBe(false);
    expect(live.hasAttribute('aria-hidden')).toBe(false);
    expect(sibling.getAttribute('aria-hidden')).toBe('true');
    expect(control.getAttribute('aria-hidden')).toBe('true');

    undo();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(document.body.querySelector('[data-aria-hidden]')).toBe(null);
  });

  it('hides the siblings of a form with controls named "firstElementChild" and "nextElementSibling"', () => {
    const wrapper = document.createElement('div');
    const form = document.createElement('form');
    const sibling = document.createElement('p');
    const firstElementChild = document.createElement('input');
    firstElementChild.name = 'firstElementChild';
    const nextElementSibling = document.createElement('input');
    nextElementSibling.name = 'nextElementSibling';
    const live = document.createElement('div');
    live.setAttribute('aria-live', 'polite');
    form.append(sibling, firstElementChild, nextElementSibling, live);
    Object.defineProperty(form, 'firstElementChild', { value: firstElementChild });
    Object.defineProperty(form, 'nextElementSibling', { value: nextElementSibling });
    const afterForm = document.createElement('div');
    wrapper.append(form, afterForm);
    const modal = document.createElement('div');
    document.body.append(wrapper, modal);

    const undo = hideOthers(new Set([modal]), document.body);

    expect(sibling.getAttribute('aria-hidden')).toBe('true');
    expect(afterForm.getAttribute('aria-hidden')).toBe('true');
    expect(live.hasAttribute('aria-hidden')).toBe(false);

    undo();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
  });

  it('hides the other children of a form with controls named "firstChild", "nextSibling" and "nodeType"', () => {
    const form = document.createElement('form');
    const firstChild = document.createElement('input');
    firstChild.name = 'firstChild';
    const nextSibling = document.createElement('input');
    nextSibling.name = 'nextSibling';
    const nodeType = document.createElement('input');
    nodeType.name = 'nodeType';
    const live = document.createElement('div');
    live.setAttribute('aria-live', 'polite');
    form.append(nextSibling, nodeType, firstChild, live);
    Object.defineProperty(form, 'firstChild', { value: firstChild });
    Object.defineProperty(form, 'nextSibling', { value: nextSibling });
    Object.defineProperty(form, 'nodeType', { value: nodeType });
    const afterForm = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(form, afterForm, modal);

    const undo = hideOthers(new Set([modal]), document.body);

    expect(form.hasAttribute('aria-hidden')).toBe(false);
    expect(firstChild.getAttribute('aria-hidden')).toBe('true');
    expect(nextSibling.getAttribute('aria-hidden')).toBe('true');
    expect(nodeType.getAttribute('aria-hidden')).toBe('true');
    expect(afterForm.getAttribute('aria-hidden')).toBe('true');

    undo();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
  });

  it('keeps the ancestors of a live region in a form with a control named "parentNode"', () => {
    const wrapper = document.createElement('div');
    const form = document.createElement('form');
    const control = document.createElement('input');
    control.name = 'parentNode';
    const live = document.createElement('div');
    live.setAttribute('aria-live', 'polite');
    form.append(control, live);
    Object.defineProperty(form, 'parentNode', { value: control });
    const other = document.createElement('div');
    wrapper.append(form, other);
    const modal = document.createElement('div');
    document.body.append(wrapper, modal);

    const undo = hideOthers(new Set([modal]), document.body);

    expect(wrapper.hasAttribute('aria-hidden')).toBe(false);
    expect(form.hasAttribute('aria-hidden')).toBe(false);
    expect(other.getAttribute('aria-hidden')).toBe('true');

    undo();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
  });

  it('hides a form with controls named "getAttribute" and "setAttribute"', () => {
    const form = document.createElement('form');
    const getAttribute = document.createElement('input');
    getAttribute.name = 'getAttribute';
    const setAttribute = document.createElement('input');
    setAttribute.name = 'setAttribute';
    form.append(getAttribute, setAttribute);
    Object.defineProperty(form, 'getAttribute', { value: getAttribute });
    Object.defineProperty(form, 'setAttribute', { value: setAttribute });
    const modal = document.createElement('div');
    document.body.append(form, modal);

    const undo = hideOthers(new Set([modal]), document.body);

    expect(form.matches('[aria-hidden="true"][data-aria-hidden="true"]')).toBe(true);

    undo();

    expect(form.hasAttribute('aria-hidden')).toBe(false);
  });

  it('restores a form with a control named "removeAttribute"', () => {
    const form = document.createElement('form');
    const control = document.createElement('input');
    control.name = 'removeAttribute';
    form.append(control);
    Object.defineProperty(form, 'removeAttribute', { value: control });
    const afterForm = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(form, afterForm, modal);

    const undo = hideOthers(new Set([modal]), document.body);
    expect(form.getAttribute('aria-hidden')).toBe('true');
    expect(afterForm.getAttribute('aria-hidden')).toBe('true');

    undo();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
    expect(document.body.querySelector('[data-aria-hidden]')).toBe(null);
  });

  it('keeps hiding a control named "parentElement" when an excluded element mounts in its form', async () => {
    const form = document.createElement('form');
    const control = document.createElement('input');
    control.name = 'parentElement';
    const live = document.createElement('div');
    live.setAttribute('aria-live', 'polite');
    form.append(control, live);
    // The form's parent is now the control and the control's parent is the
    // form, so a walk that does not stop at the control never ends. Listeners
    // left behind by other failing tests can do that, so end it here instead
    let reads = 0;
    Object.defineProperty(form, 'parentElement', {
      get() {
        reads += 1;
        return reads > 100 ? null : control;
      },
    });
    const modal = document.createElement('div');
    document.body.append(form, modal);

    const undo = hideOthers(new Set([modal]), document.body);
    expect(control.getAttribute('aria-hidden')).toBe('true');

    const excluded = document.createElement('div');
    excluded.setAttribute('data-radix-aria-hidden-exclude', '');
    form.append(excluded);
    notifyExcludedElementMounted(excluded);
    await Promise.resolve();

    expect(control.getAttribute('aria-hidden')).toBe('true');
    expect(getNearestAttribute(excluded, 'aria-hidden', document.body)).toBe(null);
    expect(reads).toBe(0);

    undo();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
  });

  it('hides the ancestors of an excluded element that unmounts from a form with a control named "contains"', async () => {
    const wrapper = document.createElement('div');
    const form = document.createElement('form');
    const control = document.createElement('input');
    control.name = 'contains';
    const excluded = document.createElement('div');
    excluded.setAttribute('data-radix-aria-hidden-exclude', '');
    form.append(control, excluded);
    Object.defineProperty(form, 'contains', { value: control });
    wrapper.append(form);
    const modal = document.createElement('div');
    document.body.append(wrapper, modal);

    const undo = hideOthers(new Set([modal]), document.body);
    expect(wrapper.hasAttribute('aria-hidden')).toBe(false);

    notifyExcludedElementUnmounting(excluded);
    excluded.remove();
    await Promise.resolve();

    expect(wrapper.getAttribute('aria-hidden')).toBe('true');

    undo();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
  });

  it('does not hide a form with a control named "isConnected" that unmounts along with an excluded element', async () => {
    const form = document.createElement('form');
    const control = document.createElement('input');
    control.name = 'isConnected';
    const excluded = document.createElement('div');
    excluded.setAttribute('data-radix-aria-hidden-exclude', '');
    form.append(control, excluded);
    Object.defineProperty(form, 'isConnected', { value: control });
    const modal = document.createElement('div');
    document.body.append(form, modal);

    const undo = hideOthers(new Set([modal]), document.body);
    expect(form.hasAttribute('aria-hidden')).toBe(false);

    notifyExcludedElementUnmounting(excluded);
    form.remove();
    await Promise.resolve();

    expect(form.hasAttribute('aria-hidden')).toBe(false);

    undo();

    expect(form.querySelector('[aria-hidden]')).toBe(null);
  });

  it('supports a form with controls named "querySelectorAll" and "addEventListener" as the parent node', async () => {
    const form = document.createElement('form');
    const other = document.createElement('p');
    const querySelectorAll = document.createElement('input');
    querySelectorAll.name = 'querySelectorAll';
    const addEventListener = document.createElement('input');
    addEventListener.name = 'addEventListener';
    const modal = document.createElement('div');
    form.append(other, querySelectorAll, addEventListener, modal);
    Object.defineProperty(form, 'querySelectorAll', { value: querySelectorAll });
    Object.defineProperty(form, 'addEventListener', { value: addEventListener });
    document.body.append(form);

    const undo = hideOthers(new Set([modal]), form);

    expect(other.getAttribute('aria-hidden')).toBe('true');

    const excluded = document.createElement('div');
    excluded.setAttribute('data-radix-aria-hidden-exclude', '');
    other.append(excluded);
    notifyExcludedElementMounted(excluded);
    await Promise.resolve();

    expect(other.hasAttribute('aria-hidden')).toBe(false);

    undo();

    expect(form.querySelector('[aria-hidden]')).toBe(null);
  });

  it('stops listening on a form with a control named "removeEventListener" as the parent node', async () => {
    const form = document.createElement('form');
    const other = document.createElement('p');
    const control = document.createElement('input');
    control.name = 'removeEventListener';
    const modal = document.createElement('div');
    form.append(other, control, modal);
    Object.defineProperty(form, 'removeEventListener', { value: control });
    document.body.append(form);

    const undo = hideOthers(new Set([modal]), form);
    undo();

    expect(form.querySelector('[aria-hidden]')).toBe(null);

    other.setAttribute('aria-hidden', 'true');
    const excluded = document.createElement('div');
    excluded.setAttribute('data-radix-aria-hidden-exclude', '');
    other.append(excluded);
    notifyExcludedElementMounted(excluded);
    await Promise.resolve();

    expect(other.getAttribute('aria-hidden')).toBe('true');
  });

  it('notifies about an excluded form with a control named "dispatchEvent"', async () => {
    const app = document.createElement('div');
    const modal = document.createElement('div');
    document.body.append(app, modal);

    const undo = hideOthers(new Set([modal]), document.body);

    const form = document.createElement('form');
    form.setAttribute('data-radix-aria-hidden-exclude', '');
    const control = document.createElement('input');
    control.name = 'dispatchEvent';
    form.append(control);
    Object.defineProperty(form, 'dispatchEvent', { value: control });
    app.append(form);
    notifyExcludedElementMounted(form);
    await Promise.resolve();

    expect(app.hasAttribute('aria-hidden')).toBe(false);

    notifyExcludedElementUnmounting(form);
    form.remove();
    await Promise.resolve();

    expect(app.getAttribute('aria-hidden')).toBe('true');

    undo();

    expect(document.body.querySelector('[aria-hidden]')).toBe(null);
  });

  it('hides an element that is named "parentNode" on the document', () => {
    // `<img name="parentNode">` makes `document.parentNode` the image
    const image = document.createElement('img');
    image.setAttribute('name', 'parentNode');
    const modal = document.createElement('div');
    document.body.append(image, modal);
    Object.defineProperty(document, 'parentNode', { value: image, configurable: true });

    try {
      const undo = hideOthers(new Set([modal]), document.body);

      expect(image.getAttribute('aria-hidden')).toBe('true');

      undo();
    } finally {
      delete (document as any).parentNode;
    }

    expect(document.parentNode).toBe(null);
  });

  it('hides the other children of a form with a control named "children" inside a shadow root', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const form = document.createElement('form');
    const sibling = document.createElement('p');
    const control = document.createElement('input');
    control.name = 'children';
    const live = document.createElement('div');
    live.setAttribute('aria-live', 'polite');
    form.append(sibling, control, live);
    Object.defineProperty(form, 'children', { value: control });
    const modal = document.createElement('div');
    shadowRoot.append(form, modal);

    const undo = hideOthers(new Set([modal]), shadowRoot);

    expect(form.hasAttribute('aria-hidden')).toBe(false);
    expect(sibling.getAttribute('aria-hidden')).toBe('true');
    expect(control.getAttribute('aria-hidden')).toBe('true');

    undo();

    expect(shadowRoot.querySelector('[aria-hidden]')).toBe(null);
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
