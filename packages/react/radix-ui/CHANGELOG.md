# radix-ui

## 1.10.1

- Fixed form controls resetting when the form's `reset` event is canceled.
- Fixed `Collapsible` and `Accordion` content playing its close animation twice when its CSS sets a `display` value.
- Fixed a bug where moving the pointer away from an open submenu and onto another menu item could leave the submenu open and the hovered item un-highlighted.
- Fixed disabled `OneTimePasswordField` values being included in submitted `FormData`.
- Fixed `OneTimePasswordField` clearing its value when nothing in the pasted text is valid.
- Fixed `OneTimePasswordField.HiddenInput` not receiving the `form` attribute from `OneTimePasswordField.Root`.
- Fixed `OneTimePasswordField` treating keyboard shortcuts like Ctrl+V and Cmd+V as typed characters.
- Fixed read-only `OneTimePasswordField` values changing when pasting, typing or clearing.
- Fixed `Collapsible` and `Accordion` content size CSS variables not being set on the first render.
- Fixed consecutive arrow keys pressed before a deferred focus move completes in `RovingFocusGroup` from being swallowed.
- Fixed Shift+Tab from an item of a `RovingFocusGroup` not wrapping to the last tabbable element when the group is the first tabbable inside a `FocusScope`.
- Fixed horizontal scrolling over an RTL `ScrollArea` scrollbar so the parent only scrolls at the edges.
- Fixed `ScrollArea.Thumb` leaking its `requestAnimationFrame` scroll loop when unmounted while scrolling.
- Fixed `Select` closing as soon as an outside press starts instead of when it is released, so the press can be canceled.
- Fixed outside touch and pen taps dismissing layers before the tap completes, which could reopen a `Select` when tapping its trigger.
- Fixed disabled `Slider` values being included in submitted `FormData`.
- Fixed `Slider` continuing to follow the pointer after the main mouse button is released while another button is still pressed.
- Fixed `Slider` values changing when pressing it with the right or middle mouse button.
- Reduced unnecessary re-renders of `Select` parts.
- Fixed `Tabs.Content` replaying its animation after being hidden and shown again by `Activity`.
- Fixed `Tabs` changing the selected tab when a trigger is focused programmatically.
- Fixed an open `Toast` closing on its previous timer after its `duration` changed to `Infinity`.
- Fixed a controlled `Tooltip` that stays closed after a request to open causing other tooltips to close or skip their open delay.
- Updated dependencies: `@radix-ui/react-one-time-password-field@0.3.1`, `@radix-ui/react-password-toggle-field@0.2.8`, `@radix-ui/react-radio-group@1.5.8`, `@radix-ui/react-checkbox@1.4.8`, `@radix-ui/react-select@2.5.3`, `@radix-ui/react-slider@1.7.3`, `@radix-ui/react-switch@1.4.8`, `@radix-ui/react-form@0.3.7`, `@radix-ui/utils@0.0.8`, `@radix-ui/react-collapsible@1.2.8`, `@radix-ui/react-collection@1.2.6`, `@radix-ui/react-menu@2.3.3`, `@radix-ui/react-roving-focus@1.3.1`, `@radix-ui/react-scroll-area@1.4.7`, `@radix-ui/react-dismissable-layer@1.3.1`, `@radix-ui/react-tabs@1.2.8`, `@radix-ui/react-toast@1.3.8`, `@radix-ui/react-tooltip@1.5.3`, `@radix-ui/react-accessible-icon@1.2.7`, `@radix-ui/react-accordion@1.3.8`, `@radix-ui/react-alert-dialog@1.2.8`, `@radix-ui/react-avatar@1.3.7`, `@radix-ui/react-context-menu@2.5.3`, `@radix-ui/react-dialog@1.3.8`, `@radix-ui/react-dropdown-menu@2.3.3`, `@radix-ui/react-focus-guards@1.2.4`, `@radix-ui/react-focus-scope@1.4.1`, `@radix-ui/react-hover-card@1.3.3`, `@radix-ui/react-menubar@1.3.3`, `@radix-ui/react-navigation-menu@1.4.8`, `@radix-ui/react-popover@1.5.1`, `@radix-ui/react-popper@1.5.3`, `@radix-ui/react-portal@1.3.3`, `@radix-ui/react-presence@1.1.17`, `@radix-ui/react-slot@1.5.6`, `@radix-ui/react-toggle@1.2.7`, `@radix-ui/react-toolbar@1.2.8`, `@radix-ui/react-use-controllable-state@1.3.6`, `@radix-ui/react-use-escape-keydown@1.1.10`, `@radix-ui/react-use-layout-effect@1.1.8`, `@radix-ui/react-toggle-group@1.2.8`, `@radix-ui/react-primitive@2.2.6`, `@radix-ui/react-id@1.1.9`, `@radix-ui/react-use-callback-ref@1.1.9`, `@radix-ui/react-use-effect-event@0.0.9`, `@radix-ui/react-use-size@1.1.10`, `@radix-ui/react-arrow@1.1.23`, `@radix-ui/react-aspect-ratio@1.2.6`, `@radix-ui/react-label@2.1.23`, `@radix-ui/react-progress@1.2.7`, `@radix-ui/react-separator@1.2.6`, `@radix-ui/react-visually-hidden@1.2.19`

## 1.10.0

### Collapsible

- Fixed `Collapsible` and `Accordion` content replaying its open animation after being hidden and shown again by `<Activity>`.

### Context Menu

- Fixed selected text being cleared when opening a `ContextMenu` and choosing an item.

### Dialog

- Fixed content outside of a modal `Dialog` being hidden from assistive technology while the dialog is closed and its content is force-mounted.

### Dismissable Layer

- Added `unstable_DismissableLayer.Provider` with an `onInertElementsAdded` handler. This allows consumers the ability to better manage how outside elements are handled when appended to the DOM from inside a modal layer. This is primarily useful for dealing with compatibility issues with third party libraries that inject elements into the DOM.
- Fixed layers not dismissing when focus moves outside after an outside touch is canceled.
- Fixed outside clicks not dismissing layers rendered into another window's document, such as a `window.open` popup.
- Fixed Escape being ignored when the top `DismissableLayer` registered after its last render.

### Focus Scope

- Added a `useFocusScopeTabBoundary` hook for nested layers that move focus while an enclosing scope is paused.
- Fixed `FocusScope` losing its original stacking order after being hidden and revealed by Suspense, which let underlying dialogs reclaim focus from newer modal layers.
- Fixed `FocusScope` auto-focus, focus trapping, tab looping, and focus restoration when rendered inside an open shadow root.
- Fixed the focused element not being scrolled into view when Tab or Shift+Tab wraps inside a `FocusScope`.
- Fixed `Tab` handling around native radio groups, which are now treated as a single tab stop. Previously `Tab` could leave a looping focus scope, such as a `Dialog`, from a group at its edge. Focus also moves to the checked radio rather than the first one when a focus scope mounts.

### Form

- Fixed custom `Form` matchers always matching when they return a promise created in another window.
- Fixed the first invalid control not being focused when a `Form` is rendered into another window's document.
- Fixed `Form` validation messages not being restored when a field is edited back to its original value before it loses focus.
- Fixed outdated asynchronous custom `Form` matchers overwriting newer validation results, or restoring errors after the control is edited, unmounts, or its form resets.

### Hover Card

- Fixed `HoverCard` leaving an open or close timer running after unmount when the trigger received multiple events in quick succession.

### Menu

- Fixed a submenu trigger not clearing its pending pointer grace timer when it unmounted.

### Navigation Menu

- Fixed an open `NavigationMenu` item adding an invisible, `aria-hidden` tab stop after its trigger when its content has nothing focusable.
- Fixed `NavigationMenu.Indicator` becoming misaligned with the active trigger when a sibling item resizes.
- Fixed `NavigationMenu.Indicator` not updating its position when a scrollable navigation menu list or container scrolls.

### One Time Password Field

- **Breaking:** `OneTimePasswordField.Root` now forwards `autoFocus` to its rendered element. To auto-focus the field itself, pass `autoFocus` to the first `OneTimePasswordField.Input` instead.

  ```tsx
  <OneTimePasswordField.Root>
    <OneTimePasswordField.Input autoFocus />
    <OneTimePasswordField.Input />
    <OneTimePasswordField.Input />
  </OneTimePasswordField.Root>
  ```

  Previously `autoFocus` was documented as part of the `Root` API, but it was never passed to a rendered input element so it was effectively a no-op.

- Added new data attributes to `OneTimePasswordField` parts. Each part has an identifier that can be used to query a specific element in the DOM.
  - `data-radix-one-time-password-field-<root | input | hidden-input>`

  > [!NOTE]
  > The `data-radix-otp-input` attribute is deprecated and will be removed in the
  > next major version. Use `data-radix-one-time-password-field-input` instead.

- Changed `OneTimePasswordField` to reset to its current `defaultValue` on form reset, like a native input, instead of clearing. A controlled field resets to the value it was first rendered with.

### Password Toggle Field

- Fixed `PasswordToggleField` instances sharing their internal focus state.

### Popover

- Added a `loopFocus` prop to `Popover.Content` to control what happens when tabbing past the edges of a non-modal popover.
  - `loopFocus={true}` (default): Tab wraps around inside the popover.
  - `loopFocus={false}`: Tab leaves the popover as if it directly followed the trigger in the tab order.
    - Tab from the trigger moves focus into the open popover
    - Tab from the last control moves focus to the next element after the trigger
    - Shift+Tab from the first control moves focus back to the trigger
- Fixed a `Popover` not returning focus to its trigger when closed after it was reopened while animating out.

### Popper

- Fixed the transform origin of Popper-based content without an arrow not accounting for collision shifting, which detached origin-aware animations from their alignment point.

### Radio Group

- Fixed quickly releasing an arrow key leaving the newly focused `RadioGroup` item unchecked.

### Select

- Fixed item-aligned `Select.Content` ignoring CSS zoom outside of its shadow root when rendered into another window's document.
- Fixed `Select` hiding the active trigger from the accessibility tree before focus moves to its content element.
- Fixed `Select` losing its scroll position when scrolling away from either end of the list with the scroll buttons.
- Fixed item-aligned `Select.Content` not aligning with its trigger when CSS zoom is applied to the page.

### Slider

- Fixed arrow keys skipping the next step when a `Slider` value has more decimal places than its `min` and `step`.

### Tabs

- Fixed keyboard focus landing on `Tabs.List` instead of the active tab when tabbing back into the list after clicking a tab, and `onValueChange` being called twice when clicking an inactive tab.
- Fixed a mouse click on `Tabs.Trigger` matching `:focus-visible` and showing the keyboard focus ring.

### Toast

- Fixed a `Toast` remaining partially swiped after pointer capture was lost.
- Fixed toasts not closing automatically after the last toast was dismissed while the viewport was hovered or focused.

### Tooltip

- Fixed `Tooltip.Provider` leaving its skip-delay timer running after unmount.
- Fixed tooltip not closing when its trigger is scrolled in another window's document.
- Fixed tooltip opening on its own when its trigger received focus from script after a pointer interaction.
- Fixed tooltip closing when focusing a trigger outside the viewport causes the page to scroll.
- Fixed tooltip staying open when the browser window lost focus with the pointer over its trigger.
- Fixed tooltip opening when switching back to the browser tab while its trigger was focused.

### Other updates

- Fixed `Checkbox`, `OneTimePasswordField`, `RadioGroup`, `Select`, `Slider`, and `Switch` not being treated as disabled inside a disabled `fieldset`.
- Fixed `RadioGroup`, `Select`, `Slider`, and `Switch` not resetting with their form when rendered into another window's document.
- Fixed uncontrolled `Checkbox`, `RadioGroup`, `Select`, `Slider`, and `Switch` components resetting to a stale default on form reset.
- Fixed `RadioGroup`, `Select`, `Slider`, and `Switch` form values not matching their state after a reset.
- Fixed document and window event handlers, focus guards, active element lookups, and computed styles in components rendered into another window or iframe.
- Fixed keyboard navigation, outside interactions, `aria-hidden` handling in nested shadow roots, and scrolling in a `Dialog.Content` rendered as a sibling of `Dialog.Overlay` for components inside a shadow root.
- Fixed arrow key navigation landing on the wrong item inside an open shadow root in components built on `RovingFocusGroup`, including `RadioGroup`, `Tabs`, `ToggleGroup`, `Toolbar`, `DropdownMenu`, `ContextMenu`, `Menubar`, and `OneTimePasswordField`.
- Fixed components using `RovingFocusGroup` incorrectly moving focus to an item after the window loses and regains focus.
- Improved the performance of adding and removing collection items.
- Improved the performance of components that use `Presence` with a render function by avoiding extra synchronous renders when a DOM node is attached.

## 1.9.1

### Collapsible

- Fixed `--radix-collapsible-content-height` and `--radix-collapsible-content-width` being undefined when the measured content size is `0`.

### Dismissable Layer

- Fixed `DismissableLayer` unexpectedly dismissing via `onFocusOutside` when returning to a browser tab or window while focus was already on an outside element.

## Popover

- Fixed `Popover.Content` not being positioned against `Popover.Anchor` when the anchor is rendered before `Popover.Trigger`.

### Other updates

- Fixed portal regression with nested layers inside a modal element when both open in the same update.
- Fixed nested modal layers that open later into an external container being hidden from the accessibility tree.
- Fixed aria-hidden utilities throwing, hanging, or hiding the wrong elements when a `<form>` contains a control whose `name` or `id` matches a built-in DOM property.
- Fixed refs not being cleared when a `Presence` child is replaced by one without them.

## 1.9.0

### Accessible Icon

- Fixed `AccessibleIcon` throwing when its child is a lazy reference, such as an icon rendered by an async Server Component.

### Navigation Menu

- Improved `NavigationMenu` performance by avoiding unnecessary re-renders when opening and closing items.

### Password Toggle Field

- Fixed `PasswordToggleField.Toggle` rendering with the same `id` as the input.

### Popover

- Fixed a non-modal `Popover` mounting focus guards, which could move focus to an invisible, non-semantic element.

### Popper

- Added a `collisionStrategy` prop to Popper-based content components. Set it to `"shift"` to keep the content on its preferred side and shift it into view on collision instead of flipping it to the opposite side (the default `"flip"` behavior). This prop is available on:
  - `Popover.Content`
  - `Tooltip.Content`
  - `HoverCard.Content`
  - `DropdownMenu.Content` and `DropdownMenu.SubContent`
  - `ContextMenu.Content` and `ContextMenu.SubContent`
  - `Menubar.Content` and `Menubar.SubContent`
  - `Select.Content` (with `position="popper"`)
- Improved the performance of mounting Popper-based components while they're closed.
- Fixed a `virtualRef` anchor being lost after its component was hidden and shown again by `<Activity>`.

### Portal

- Added `Portal.Provider` to set a default portal container via context.
- Fixed `Portal` re-rendering right after it mounts in React 18 and later, except during hydration.
- Fixed a hydration error when a `Portal` is given a `container` that already exists while hydrating.

### Radio Group

- Added support for all arrow keys in `RadioGroup` regardless of `orientation`, matching native radio groups and the WAI-ARIA radio group pattern.

### Select

- Fixed `Select` items remaining selectable when the `Select` becomes disabled while open.

### Slider

- Added a `thumbAlignment` prop to `Slider.Root`.
  - `"edge-proportional"`: Stops thumbs at the slider's edges, keeping them within its bounds. The value is proportional to the pointer's position along the slider, so a dragged thumb moves slightly less than the pointer. This is the default and matches existing behavior.
  - `"edge"`: Stops thumbs at the slider's edges like `"edge-proportional"`, while keeping the point where a thumb was grabbed under the pointer as it is dragged.
  - `"center"`: Centers thumbs on the slider's edges at the minimum and maximum values, letting them extend past the edges.
- Added an `origin` prop to `Slider.Range`. With a single thumb, the range fills from `origin` to the thumb instead of from `min`, which suits sliders centered on a value such as `0`.
- Fixed `Home` and `End` moving the first or last thumb instead of the focused thumb in sliders with multiple thumbs.
- Fixed focus jumping to a different thumb when the thumb being moved reaches another thumb's value.
- Fixed values being rounded off the step grid when `min` has more decimal places than `step`.
- Fixed `onValueCommit` being called before `onValueChange` for keyboard interactions. Each key press now calls `onValueChange` and then `onValueCommit`, matching pointer interactions.
- Fixed `minStepsBetweenThumbs` producing floating-point values or blocking valid steps when using a fractional step.
- Fixed focus moving to a `Slider` thumb after a form reset.
- Fixed pointer presses on the track not moving stacked thumbs when `preserveThumbOrder` is enabled.
- Fixed pressing an element inside `Slider.Thumb` moving the thumb as if the track was pressed.
- Fixed touch drags on a `Slider` stopping after the first move in some browsers. `Slider.Root` now sets `touch-action: none` by default for non-disabled sliders.
- Fixed `onValueCommit` being called during render for keyboard interactions in uncontrolled sliders, which caused a React warning and could call it twice in Strict Mode.
- Fixed `onValueCommit` not being called when a slider drag ended after a touch was cancelled.

### Tooltip

- Fixed a closed `Tooltip` re-rendering when its trigger mounts.

### Other updates

- Fixed `Presence` re-rendering right after it mounts while not present.
- Fixed `useId` scheduling a redundant update after mount in React 18 and later.

## 1.8.4

### Toast

- Fixed toasts not rendering in React versions without `startTransition`.
- Fixed `Toast.Viewport` being hidden from assistive technology while a modal popover is open.

### Other updates

- Added `src` directory to published files for improved sourcemap support.

## 1.8.3

- Improved the performance of mounting `Checkbox`, `RadioGroup` and `Switch` outside of forms. The hidden form input is no longer mounted and immediately removed on client renders.
- Fixed a trapped `FocusScope` moving focus to its container when an element inside it was removed while focus was moving between two elements.

## 1.8.2

### Context Menu

- Fixed nested context menu triggers opening on a single touch long press. Only the innermost trigger now starts the long press timer.

### Dialog

- Fixed taps on `Dialog.Overlay` often not closing a modal dialog on iOS Safari.
- Fixed broken aria attribute references for `Dialog.Title`, `Dialog.Description` and `Dialog.Content` elements with `id` props.

### Dismissable Layer

- Fixed a regression where a layer with `disableOutsidePointerEvents` could be un-clickable on the first frame it appears. While imperceptible to users, this can surface in tests forcing users to use timeout hacks.
- Moved to deferring outside interaction dispatch for programmatic clicks until React finishes the current passive effect commit.

### Radio Group

- Added `aria-disabled` to the root group element.

### Scroll Area

- Added explicit `presentation` role to `ScrollArea.Content` to prevent browsers from inferring `table` based on its display style.

### Select

- Fixed React warning when composing `ScrollArea` inside `Select` due to conflicting inline `overflow` styles.

### Slider

- Removed `aria-disabled` attribute for enabled slider elements.

### Other updates

- Fixed a bug where a closed `DropdownMenu`, `ContextMenu` or `Menubar` moved focus when the pointer moved over it while animating out.
- Fixed collision-flipped submenus closing before pointer clicks land in React 19.
- Improved the performance of hiding content outside of modal components. Elements that are never rendered are no longer marked, and `<script>` elements no longer prevent their ancestors from being hidden.
- Fixed type resolution for subpath imports when using `"moduleResolution": "node"`.
- Fixed `Escape` and `Tab` being handled while an [input method editor composition](https://developer.mozilla.org/en-US/docs/Glossary/Input_method_editor) is open.

## 1.8.1

- Fixed a type regression where callback props that were previously declared as methods rejected handlers whose parameter is narrower than the prop's.

## 1.8.0

### Context Menu

- Allowed `side`, `sideOffset`, and `align` props to be overridden on `ContextMenu.Content`.

### Navigation Menu

- Added `data-state` attribute to the content element when using `NavigationMenu.Viewport` for consistency.

### Popover

- Fixed `aria-controls` being set on `Popover.Trigger` while the popover is closed.

### Select

- Fixed content alignment when all items are disabled.
- Fixed a bug where updating a `Select` value programmatically while inside a `<form>` would dispatch a `click` event from the hidden bubble select that propagated to ancestor `onClick` handlers.

### Slider

- Fixed a bug where updating a `Slider` value programmatically while inside a `<form>` would dispatch an `input` event that propagated to ancestor `onInput` handlers.

### Slot

- Fixed `Slot` throwing when an `asChild` child is a lazy reference whose resolved value is itself a lazy reference.

### Toast

- Fixed `Toast.Viewport` forcing a still-hydrating Suspense boundary to client-render.

### Tooltip

- Fixed a bug where tabbing away from a focusable tooltip trigger nested in a modal popover moved focus to the popover's root instead of the next element in the popover.

### Other updates

- Allow explicit `undefined` for all optional types for compatibility with TypeScript's `exactOptionalPropertyTypes` flag.
- Fixed bugs in form-nested control components where a user-driven change was treated as programmatic in some cases, preventing bubbled event handlers from being called.
- Fixed timing bugs in `useCallbackRef`.
- Fixed `FocusScope` throwing a `TypeError` in test environments after teardown.
- Fixed a bug resulting from incorrect tree-shaking in SWC-minified code.
- Some small and breaking changes in unstable collection APIs. This package is an internal utility, undocumented, and unstable APIs may change without a major version bump. Capturing those changes here just in case you did a naughty and used them.
  - Renamed `unstable_CollectionProps` to `unstable_CollectionSlotProps` and `unstable_CollectionItemMap` to `unstable_CollectionDict`.
  - Added `useGetCollection` to the functions returned from `unstable_createCollection`.
  - Fixed display names of the collection context providers returned from `unstable_createCollection`.
  - Fixed collections keeping a stale item order when React moved items in the DOM without remounting them.

## 1.7.0

### Dialog

- Fixed nested, portalled layers being unusable inside a modal layer. A non-modal popover rendered inside a modal Dialog previously broke some user interactions because the modal layer's trapped `FocusScope` reclaimed focus, and its `RemoveScroll` only allowed scrolling within the modal content.

### Navigation Menu

- Added a `disableToggle` prop to `NavigationMenu.Sub`.
  - `true`: Clicking the trigger of an already-open submenu item keeps it open. This is the default and matches existing behavior.
  - `false`: Clicking the trigger of a submenu item toggles it open or closed.
- Added an `activationMode` prop to `NavigationMenu.Root` and `NavigationMenu.Sub`.
  - `"automatic"`: Hovering or focusing a trigger opens its item, and moving away from the trigger closes it after a short delay. This is the default and matches existing behavior.
  - `"manual"`: Pointer entry and focus never open an item. The item opens when its trigger is clicked.
  - When `activationMode` is omitted on `NavigationMenu.Sub`, it inherits the value from the parent `NavigationMenu.Root`, so setting `"manual"` on the root also applies to submenus unless a submenu opts back in to `"automatic"`.
- Fixed a bug where a submenu's `defaultValue` was reset when an external element was focused before the menu opened.
- Fixed a bug where `NavigationMenu.Viewport` discarded its children and rendered the active content in their place. The active content is now rendered inside the consumer's element alongside any children it already had.

### Popover

- Added `Popover.Title` and `Popover.Description` parts that provide accessible names and descriptions for popover content.

### Scroll Area

- Added a `ScrollArea.Content` part so consumers can own the wrapper element implicitly rendered by `ScrollArea.Viewport`. Pass `disableImplicitContentElement` to the viewport and render `ScrollArea.Content` as its child.

  ```tsx
  <ScrollArea.Root>
    <ScrollArea.Viewport disableImplicitContentElement>
      <ScrollArea.Content>{children}</ScrollArea.Content>
    </ScrollArea.Viewport>
    <ScrollArea.Scrollbar>
      <ScrollArea.Thumb />
    </ScrollArea.Scrollbar>
  </ScrollArea.Root>
  ```

  In the next major release, the viewport will no longer render this element implicitly. We recommend migrating to this API now for a smoother upgrade.

- Fixed a bug where `asChild` on `ScrollArea.Viewport` merged props onto the implicit content element instead of the consumer's element.

### Slider

- Added a `preserveThumbOrder` prop to `Slider` that prevents thumbs from crossing over one another. When enabled, each thumb is constrained to the values of its neighbors instead of swapping positions when dragged past them.

### Other updates

- Added support for multiple `aria-describedby` attributes, so id strings from a component and its child are merged, normalized, and deduplicated instead of one replacing the other.
- Fixed a bug where internal event handlers were still called on disabled `Select.Item` elements.
- Fixed a bug where a paused `Toast` would not auto-close after its `duration` changed while the timer was paused.
- Fixed a bug where a focused element inside `Tabs.Content` did not fire a blur event before the tab switched. `Tabs.Trigger` now moves focus before the tab's state change.
- Fixed compatibility issues with React Server Components.

## 1.6.6, 1.6.7

- Reverted breaking changes that caused compatibility issues with React Server Components.

## 1.6.5

- Republish through CI to attach provenance attestations. The previous versions of these packages were published manually outside of CI and therefore shipped without provenance; this patch re-releases the same code through the CI pipeline so every package includes an attestation.

## 1.6.4

- Fixed a regression where importing primitives from the root `radix-ui` entry point erased every primitive's types to `any`.

## 1.6.3

### Dialog

- Fixed broken ARIA references in Dialogs where title or description elements are not rendered.

### Slider

- Fixed a bug where `onValueCommit` was not called when a slider thumb was dragged across another thumb.

### Toast

- Fixed `Toast` removing non-focused toasts when pressing `Escape`.

### Tooltip

- Fixed a bug where `Tooltip.Content` children were mounted to the DOM twice.

### Other updates

- Fixed overriding inline animation style in `Popper.Content`.
- Improved tree-shaking so bundlers can drop unused components. Component parts are now marked `/* @__PURE__ */` and use named render functions instead of `Component.displayName = ...` assignments, which previously prevented dead-code elimination with some bundlers.
- Widened `virtualRef` prop type to allow `RefObject<Measurable | null>` in popover components.
- Fixed dev-only checks with conditional exports to drop dev-warnings from production builds.
- Added per-primitive subpath entry points so each primitive can be imported directly, eg. `import { Accordion } from 'radix-ui/accordion'` or `import * as Accordion from 'radix-ui/accordion'`. This mirrors the namespaced exports available from the root `radix-ui` entry point.
- Fixed a bug where updating a `Checkbox`, `Switch`, or `RadioGroup` value programmatically (eg. a "select all" control) while inside a `<form>` would dispatch a `click` event from the hidden bubble input that propagated to ancestor `onClick` handlers.

## 1.6.2

### Other updates

- Added CSS custom properties for Navigation Menu item indicators' translate values.
- Fixed a bug in Dismissable Layer causing background nested popovers to close all layers on outside click
- Fixed runtime errors for `Form.Message`, `Form.Control`, `Form.Label` and `Form.ValidityState` that are correctly rendered outside of `Form.Field` components
- Fixed a bug in form control components to ensure their values are updated when their associated form's is reset. This affects `RadioGroup`, `Slider`, `Select`, and `Switch`.
- Fixed menu items, tab triggers, toolbar links, and select items intercepting `Space`/`Enter` keys that originate from focusable descendants.
- Fixed a bug where calling an event handler without an argument would throw, preventing successive event handlers from being called. This affected all components that accept event handlers with internal implementations.
- Fixed a bug in Context Menu to ensure that the menu properly re-anchors to the latest pointer position when re-triggered in its open state.
- Fixed stale `onEscapeKeyDown`/`onDismiss` handlers on React 19.2.
- Fixed items in a Roving Focus Group not being auto-focused on mount within a Focus Scope component.
- Fixed a regression in Dismissable Layer originating from a [bug in React's `useEffectEvent`](https://github.com/react/react/pull/34831).
- Fixed `--radix-scroll-area-corner-width` and `--radix-scroll-area-corner-height` not resetting to `0` when a corner is removed. Previously these values would stick around and leave a permanent gap on the remaining scrollbar.
- Fixed a bug in Slider where stepping with the keyboard would skip a valid value when the current value is off the step grid. Stepping now snaps to the next step-aligned value in the direction of travel, matching native `<input type="range">` behavior.

## 1.6.1

- Cleared the close timer when unmounting `Toast` components to prevent memory leaks and errors in test environments.
- Fixed infinite re-render loop in React 19 caused by unstable composed ref callback references.
- Removed global `React.CSSProperties` augmentation from emitted declaration files.

## 1.6.0

```tsx
const Slot = createSlot<HTMLButtonElement, MyCustomButtonProps>('Slot');
```

### Avatar

- Fixed several edge cases with Avatar's loading state
  - An avatar's fallback would not be displayed again if its image component unmounted. This is now fixed.
  - Rendering multiple `Avatar.Image` components per `Avatar.Root` was never supported and results in buggy, unpredictable behavior. We now warn about this in development.
  - Zero-sized images were treated as `loading`, meaning that `onLoadingStatusChange` is never called once loaded. A zero-sized image now triggers an `error` status on load.

### Password Toggle Field

- Renamed misspelled `onVisiblityChange` prop to `onVisibilityChange`.
- Fixed prop type definitions to include `asChild` for all component parts.

### Scroll Area

- Stabilized the viewport style tag unless the nonce changes.

### Slot

- `SlotProps` and `createSlot` now accept generic type arguments to specify the type of element a slot should render, as well as its props.

### Toggle Group

- Updated single-select and multi-select toggle groups to use the `radiogroup` and `toolbar` roles, respectively.

### Select

- Allowed a `Select.Item` with an empty string value to act as a "clear" option. Selecting it resets the selection back to the placeholder, restoring the native `<select>` behavior for optional selects. Previously using an empty string value would throw an error.
- Fixed a bug where typeahead search resulted in focusing an element that no longer exists.

### Other updates

- Fixed a regression in that caused submenu misalignment when using custom portals.
- Removed dev-only warnings for dialogs when title and/or description is not rendered.
- Fixed a bug where menus and submenus remained open after a window loses focus.
- Fixed Dismissable Layer so outside interactions stopped by extension UI overlays do not dismiss dialogs or popovers.
- Fixed `Duplicate index signature` errors that surfaced when consuming multiple packages together.

## 1.5.0

### Context Menu

- Added support for a controlled `open` prop on `ContextMenu.Root`. This is intended for reading the open state and closing the menu programmatically, though we discourage opening the menu programmatically since opening the menu depends on user interaction to position the menu.

  ```tsx
  function ControlledContextMenu() {
    const [open, setOpen] = React.useState(false);
    return (
      <ContextMenu.Root open={open} onOpenChange={setOpen}>
        <ContextMenu.Trigger>Open</ContextMenu.Trigger>
        <ContextMenu.Content>
          <button type="button" onClick={() => setOpen(false)}>
            Close me
          </button>
          <ContextMenu.Item>Item 1</ContextMenu.Item>
          <ContextMenu.Item>Item 2</ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Root>
    );
  }
  ```

- Fixed a bug in where submenus remained expanded after re-opening on long-press touch events.

### Dialog

- Fixed a bug where iOS text selection and editing on HTML inputs within dialogs were broken.
- Fixed a bug causing disabled pointer events in closed dialogs.

### One-Time Password Field

- Fixed pasting into One-Time Password Field in environments that do not support the legacy `"Text"` clipboard format by reading the pasted value as `"text/plain"`.
- Fixed issues with focus management in React 19.2+.
- Fixed a bug to ensure that pasted values exceeding the field length are truncated.

### Popper

- Fixed a "Maximum update depth exceeded" bug for pages with a large number of popper instances.
- Exposed `data-side` and `data-align` on `PopperAnchor` element

### Presence

- Fixed a "Maximum update depth exceeded" bug in React 19 that could occur when `Presence` was given a child with an unstable ref.

### Radio Group

- Added unstable `RadioGroupItemProvider`, `RadioGroupItemTrigger` and `RadioGroupItemBubbleInput` parts. These expose the previously internal composition of a radio item that included a visually hidden `input` so consumers can directly access and recompose them. The `RadioGroupItem` component continues to render them by default.

  ```tsx
  import { RadioGroup } from 'radix-ui';

  function ExampleRadioGroup() {
    return (
      <RadioGroup.Root>
        {['one', 'two', 'three'].map((value) => (
          <RadioGroup.unstable_ItemProvider key={value} value={value}>
            <RadioGroup.unstable_ItemTrigger>
              <RadioGroup.Indicator />
            </RadioGroup.unstable_ItemTrigger>
            {/* the hidden input is now exposed and can be omitted if not needed */}
            <RadioGroup.unstable_ItemBubbleInput />
          </RadioGroup.unstable_ItemProvider>
        ))}
      </RadioGroup.Root>
    );
  }
  ```

### Select

- Added unstable `Provider` and `BubbleInput` parts to Select. These expose the previously internal composition that included a visually hidden `select` so consumers can directly access and recompose them. `Select` continues to render them by default.

  ```tsx
  import { Select } from 'radix-ui';

  function ExampleSelect() {
    return (
      <Select.unstable_Provider>
        <Select.Trigger />
        <Select.Portal />
        {/* the hidden input is now exposed and can be omitted if not needed */}
        <Select.unstable_BubbleInput />
      </Select.unstable_Provider>
    );
  }
  ```

- Added support for presence-based exit animations.
- Fixed the bubble hidden input so that submits an empty string when no value is selected.
- Fixed select closing unexpectedly after touch-scrolling its content when rendered inside an open shadow DOM.
- Fixed `SelectValue` logging invalid prop errors when used with both `asChild` and a placeholder

### Slider

- Added unstable `ThumbProvider`, `ThumbTrigger`, and `BubbleInput` parts to Slider. `SliderThumb` was previously a single component that implicitly rendered a hidden native input for form submission. It is now composed from these new parts, which are exposed so consumers can decouple the visually hidden input from the thumb. `SliderThumb` continues to render them by default.

  ```tsx
  import { Slider } from 'radix-ui';

  function ExampleSlider() {
    return (
      <Slider.Root defaultValue={[data.price.min, data.price.max]}>
        <Slider.Track>
          <Slider.Range />
        </Slider.Track>

        <Slider.unstable_ThumbProvider name="price[min]">
          <Slider.unstable_ThumbTrigger />
          {/* the hidden input is now exposed and can be omitted if not needed */}
          <Slider.unstable_BubbleInput />
        </Slider.unstable_ThumbProvider>

        <Slider.unstable_ThumbProvider name="price[max]">
          <Slider.unstable_ThumbTrigger />
          <Slider.unstable_BubbleInput />
        </Slider.unstable_ThumbProvider>
      </Slider.Root>
    );
  }
  ```

- Added `focusVisible` for non-keyboard interactions with slider thumbs for progressively enabling styles using `:focus-visible` alongside programmatic focus management.
- Fixed a Slider bug where very small `step` values made the thumbs unresponsive.
- Fixed focus bugs for sliders in a scrollable context.

### Slot

- Added support for nested `Slottable` items via a render prop. This allows a slotted element to be wrapped while still merging Slot props and refs onto it.
- Fixed infinite re-render loop in React 19 caused by `Slot` creating a new ref callback on every render.
- Improved error messages for invalid slot children.

### Switch

- Added unstable `Provider`, `Trigger` and `BubbleInput` parts to Switch. These expose the previously internal composition that included a visually hidden `input` so consumers can directly access and recompose them. The `Switch` component continues to render them by default.

  ```tsx
  import { Switch } from 'radix-ui';

  function ExampleSwitch() {
    return (
      <Switch.unstable_Provider>
        <Switch.unstable_Trigger>
          <Switch.Thumb />
        </Switch.unstable_Trigger>
        {/* the hidden input is now exposed and can be omitted if not needed */}
        <Switch.unstable_BubbleInput />
      </Switch.unstable_Provider>
    );
  }
  ```

### Tooltip

- Fixed a runtime error when an event target is a non-Node entity.
- Fixed a Tooltip bug so that `skipDelayDuration={0}` works as expected. Previously, the open delay could still be skipped when moving between triggers.

### Other changes

- Use React's built-in `useSyncExternalStore` (React 18+) instead of importing the CJS-only `use-sync-external-store/shim`, with a fallback for React < 18. The shim called `require("react")` at module-evaluation time, which crashed ESM-only browser bundles when importing some components from the `radix-ui` package.
- Fixed triggers referencing a non-existent elements via `aria-controls` when their content is removed from the DOM (credit to [@dodomorandi](https://github.com/dodomorandi) for the [original PR](https://github.com/radix-ui/primitives/pull/3243)).
- Fixed a performance bottleneck where opening an overlay re-scanned the document and re-inserted the focus guards on every mount, forcing a synchronous reflow. The shared guard pair is now cached and only written to the DOM when their edge position actually changes.
- Added missing `use client` directives to modules causing errors in RSC modules.
- Added `align` prop to `Menu.SubContent`.
- Fixed missing `data-state` attribute for Scroll Area scrollbars.
- Allow to specify container for `Toast.Announce`.

## 1.4.3

### One-Time Password Field

- Fixed a bug so that all input elements are disabled when the `Root` component is disabled
- Fixed a bug with iOS Chrome autocomplete (#3641)

### Popper

- Fixed a bug causing infinite render loops

### Presence

- Ensured that the `animationend` event is handled correctly when the keyframe has escapable characters (#2763)

### Slot

- Fixed an issue with how slot components interact with lazy React components in React 19. In the case of a lazy component instance, the resulting promise must be consumed to render the desired component.

### Toast

- Fixed several accessibility issues:
  - Removed `aria-hidden` from the focusable element, as these elements are already empty and won't be read by screen readers
  - Removed `role=status` from list item element (see [w3.org documentation for List Item](https://www.w3.org/TR/html-aria/#docconformance))
  - Remove useless default `aria-atomic` from `role=status`

### Other changes

- Added `displayName` to internal context objects for improved debugging

## 1.4.2

- Updated dependencies: `@radix-ui/react-dismissable-layer@1.1.10`, `@radix-ui/react-navigation-menu@1.2.13`, `@radix-ui/react-visually-hidden@1.2.3`, `@radix-ui/react-dropdown-menu@2.1.15`, `@radix-ui/react-alert-dialog@1.1.14`, `@radix-ui/react-aspect-ratio@1.1.7`, `@radix-ui/react-context-menu@2.2.15`, `@radix-ui/react-roving-focus@1.1.10`, `@radix-ui/react-toggle-group@1.1.10`, `@radix-ui/react-collapsible@1.1.11`, `@radix-ui/react-focus-scope@1.1.7`, `@radix-ui/react-radio-group@1.3.7`, `@radix-ui/react-scroll-area@1.2.9`, `@radix-ui/react-hover-card@1.1.14`, `@radix-ui/react-accordion@1.2.11`, `@radix-ui/react-separator@1.1.7`, `@radix-ui/react-checkbox@1.3.2`, `@radix-ui/react-progress@1.1.7`, `@radix-ui/react-menubar@1.1.15`, `@radix-ui/react-popover@1.1.14`, `@radix-ui/react-toolbar@1.1.10`, `@radix-ui/react-tooltip@1.2.7`, `@radix-ui/react-avatar@1.1.10`, `@radix-ui/react-dialog@1.1.14`, `@radix-ui/react-popper@1.2.7`, `@radix-ui/react-portal@1.1.9`, `@radix-ui/react-select@2.2.5`, `@radix-ui/react-slider@1.3.5`, `@radix-ui/react-switch@1.2.5`, `@radix-ui/react-toggle@1.1.9`, `@radix-ui/react-arrow@1.1.7`, `@radix-ui/react-label@2.1.7`, `@radix-ui/react-toast@1.2.14`, `@radix-ui/react-form@0.1.7`, `@radix-ui/react-menu@2.1.15`, `@radix-ui/react-slot@1.2.3`, `@radix-ui/react-tabs@1.1.12`, `@radix-ui/react-accessible-icon@1.1.7`, `@radix-ui/react-one-time-password-field@0.1.7`, `@radix-ui/react-collection@1.1.7`, `@radix-ui/react-primitive@2.1.3`, `@radix-ui/react-password-toggle-field@0.1.2`

## 1.4.1

- Updated dependencies: `@radix-ui/react-slot@1.2.2`, `@radix-ui/react-checkbox@1.3.1`, `@radix-ui/react-alert-dialog@1.1.13`, `@radix-ui/react-collection@1.1.6`, `@radix-ui/react-dialog@1.1.13`, `@radix-ui/react-menu@2.1.14`, `@radix-ui/react-popover@1.1.13`, `@radix-ui/react-primitive@2.1.2`, `@radix-ui/react-select@2.2.4`, `@radix-ui/react-tooltip@1.2.6`, `@radix-ui/react-accordion@1.2.10`, `@radix-ui/react-menubar@1.1.14`, `@radix-ui/react-navigation-menu@1.2.12`, `@radix-ui/react-one-time-password-field@0.1.6`, `@radix-ui/react-roving-focus@1.1.9`, `@radix-ui/react-slider@1.3.4`, `@radix-ui/react-toast@1.2.13`, `@radix-ui/react-context-menu@2.2.14`, `@radix-ui/react-dropdown-menu@2.1.14`, `@radix-ui/react-arrow@1.1.6`, `@radix-ui/react-aspect-ratio@1.1.6`, `@radix-ui/react-avatar@1.1.9`, `@radix-ui/react-collapsible@1.1.10`, `@radix-ui/react-dismissable-layer@1.1.9`, `@radix-ui/react-focus-scope@1.1.6`, `@radix-ui/react-form@0.1.6`, `@radix-ui/react-hover-card@1.1.13`, `@radix-ui/react-label@2.1.6`, `@radix-ui/react-password-toggle-field@0.1.1`, `@radix-ui/react-popper@1.2.6`, `@radix-ui/react-portal@1.1.8`, `@radix-ui/react-progress@1.1.6`, `@radix-ui/react-radio-group@1.3.6`, `@radix-ui/react-scroll-area@1.2.8`, `@radix-ui/react-separator@1.1.6`, `@radix-ui/react-switch@1.2.4`, `@radix-ui/react-tabs@1.1.11`, `@radix-ui/react-toggle@1.1.8`, `@radix-ui/react-toggle-group@1.1.9`, `@radix-ui/react-toolbar@1.1.9`, `@radix-ui/react-visually-hidden@1.2.2`, `@radix-ui/react-accessible-icon@1.1.6`

## 1.4.0

### Introduce new Password Toggle Field primitive

This new primitive provides components for rendering a password input alongside a button to toggle its visibility. Aside from its primary functionality, it also includes:

- Returning focus to the input when toggling with a pointer
- Maintaining focus when toggling with keyboard or virtual navigation
- Resetting visibility to hidden after form submission to prevent accidental storage
- Implicit accessible labeling for icon-based toggle buttons

This API is currently unstable, and we hope you'll help us test it out! Import the primitive using the `unstable_` prefix.

```tsx
import { unstable_PasswordToggleField as PasswordToggleField } from 'radix-ui';

function FieldWithIconToggle() {
  return (
    <PasswordToggleField.Root>
      <PasswordToggleField.Input />
      <PasswordToggleField.Toggle>
        <PasswordToggleField.Icon visible={<EyeOpenIcon />} hidden={<EyeClosedIcon />} />
      </PasswordToggleField.Toggle>
    </PasswordToggleField.Root>
  );
}

function FieldWithTextToggle() {
  return (
    <PasswordToggleField.Root>
      <PasswordToggleField.Input />
      <PasswordToggleField.Toggle>
        <PasswordToggleField.Slot visible="Hide password" hidden="Show password" />
      </PasswordToggleField.Toggle>
    </PasswordToggleField.Root>
  );
}
```

### Other updates

- Add unstable `Provider`, `Trigger` and `BubbleInput` parts to Checkbox ([#3459](https://github.com/radix-ui/primitives/pull/3459))
- Updated dependencies: `@radix-ui/react-slot@1.2.1`, `@radix-ui/react-one-time-password-field@0.1.5`, `@radix-ui/react-checkbox@1.3.0`, `@radix-ui/react-radio-group@1.3.5`, `@radix-ui/react-password-toggle-field@0.1.0`, `@radix-ui/react-alert-dialog@1.1.12`, `@radix-ui/react-collection@1.1.5`, `@radix-ui/react-dialog@1.1.12`, `@radix-ui/react-menu@2.1.13`, `@radix-ui/react-popover@1.1.12`, `@radix-ui/react-primitive@2.1.1`, `@radix-ui/react-select@2.2.3`, `@radix-ui/react-tooltip@1.2.5`, `@radix-ui/react-accordion@1.2.9`, `@radix-ui/react-menubar@1.1.13`, `@radix-ui/react-navigation-menu@1.2.11`, `@radix-ui/react-roving-focus@1.1.8`, `@radix-ui/react-slider@1.3.3`, `@radix-ui/react-toast@1.2.12`, `@radix-ui/react-context-menu@2.2.13`, `@radix-ui/react-dropdown-menu@2.1.13`, `@radix-ui/react-arrow@1.1.5`, `@radix-ui/react-aspect-ratio@1.1.5`, `@radix-ui/react-avatar@1.1.8`, `@radix-ui/react-collapsible@1.1.9`, `@radix-ui/react-dismissable-layer@1.1.8`, `@radix-ui/react-focus-scope@1.1.5`, `@radix-ui/react-form@0.1.5`, `@radix-ui/react-hover-card@1.1.12`, `@radix-ui/react-label@2.1.5`, `@radix-ui/react-popper@1.2.5`, `@radix-ui/react-portal@1.1.7`, `@radix-ui/react-progress@1.1.5`, `@radix-ui/react-scroll-area@1.2.7`, `@radix-ui/react-separator@1.1.5`, `@radix-ui/react-switch@1.2.3`, `@radix-ui/react-tabs@1.1.10`, `@radix-ui/react-toggle@1.1.7`, `@radix-ui/react-toggle-group@1.1.8`, `@radix-ui/react-toolbar@1.1.8`, `@radix-ui/react-visually-hidden@1.2.1`, `@radix-ui/react-accessible-icon@1.1.5`

## 1.3.4

- Updated dependencies: `@radix-ui/react-use-is-hydrated@0.1.0`, `@radix-ui/react-presence@1.1.4`, `@radix-ui/react-avatar@1.1.7`, `@radix-ui/react-one-time-password-field@0.1.4`, `@radix-ui/react-checkbox@1.2.3`, `@radix-ui/react-collapsible@1.1.8`, `@radix-ui/react-dialog@1.1.11`, `@radix-ui/react-hover-card@1.1.11`, `@radix-ui/react-menu@2.1.12`, `@radix-ui/react-navigation-menu@1.2.10`, `@radix-ui/react-popover@1.1.11`, `@radix-ui/react-radio-group@1.3.4`, `@radix-ui/react-scroll-area@1.2.6`, `@radix-ui/react-tabs@1.1.9`, `@radix-ui/react-toast@1.2.11`, `@radix-ui/react-tooltip@1.2.4`, `@radix-ui/react-accordion@1.2.8`, `@radix-ui/react-alert-dialog@1.1.11`, `@radix-ui/react-context-menu@2.2.12`, `@radix-ui/react-dropdown-menu@2.1.12`, `@radix-ui/react-menubar@1.1.12`

## 1.3.3

- Updated dependencies: `@radix-ui/react-one-time-password-field@0.1.3`, `@radix-ui/react-roving-focus@1.1.7`, `@radix-ui/react-menu@2.1.11`, `@radix-ui/react-menubar@1.1.11`, `@radix-ui/react-radio-group@1.3.3`, `@radix-ui/react-tabs@1.1.8`, `@radix-ui/react-toggle-group@1.1.7`, `@radix-ui/react-toolbar@1.1.7`, `@radix-ui/react-context-menu@2.2.11`, `@radix-ui/react-dropdown-menu@2.1.11`

## 1.3.2

- Updated dependencies: `@radix-ui/react-use-effect-event@0.0.2`, `@radix-ui/react-avatar@1.1.6`, `@radix-ui/react-one-time-password-field@0.1.2`, `@radix-ui/react-use-controllable-state@1.2.2`, `@radix-ui/react-accordion@1.2.7`, `@radix-ui/react-checkbox@1.2.2`, `@radix-ui/react-collapsible@1.1.7`, `@radix-ui/react-context-menu@2.2.10`, `@radix-ui/react-dialog@1.1.10`, `@radix-ui/react-dropdown-menu@2.1.10`, `@radix-ui/react-hover-card@1.1.10`, `@radix-ui/react-menubar@1.1.10`, `@radix-ui/react-navigation-menu@1.2.9`, `@radix-ui/react-popover@1.1.10`, `@radix-ui/react-radio-group@1.3.2`, `@radix-ui/react-roving-focus@1.1.6`, `@radix-ui/react-select@2.2.2`, `@radix-ui/react-slider@1.3.2`, `@radix-ui/react-switch@1.2.2`, `@radix-ui/react-tabs@1.1.7`, `@radix-ui/react-toast@1.2.10`, `@radix-ui/react-toggle@1.1.6`, `@radix-ui/react-toggle-group@1.1.6`, `@radix-ui/react-tooltip@1.2.3`, `@radix-ui/react-alert-dialog@1.1.10`, `@radix-ui/react-menu@2.1.10`, `@radix-ui/react-toolbar@1.1.6`

## 1.3.1

- Updated dependencies: `@radix-ui/react-use-effect-event@0.0.1`, `@radix-ui/react-one-time-password-field@0.1.1`, `@radix-ui/react-use-controllable-state@1.2.1`, `@radix-ui/react-accordion@1.2.6`, `@radix-ui/react-checkbox@1.2.1`, `@radix-ui/react-collapsible@1.1.6`, `@radix-ui/react-context-menu@2.2.9`, `@radix-ui/react-dialog@1.1.9`, `@radix-ui/react-dropdown-menu@2.1.9`, `@radix-ui/react-hover-card@1.1.9`, `@radix-ui/react-menubar@1.1.9`, `@radix-ui/react-navigation-menu@1.2.8`, `@radix-ui/react-popover@1.1.9`, `@radix-ui/react-radio-group@1.3.1`, `@radix-ui/react-roving-focus@1.1.5`, `@radix-ui/react-select@2.2.1`, `@radix-ui/react-slider@1.3.1`, `@radix-ui/react-switch@1.2.1`, `@radix-ui/react-tabs@1.1.6`, `@radix-ui/react-toast@1.2.9`, `@radix-ui/react-toggle@1.1.5`, `@radix-ui/react-toggle-group@1.1.5`, `@radix-ui/react-tooltip@1.2.2`, `@radix-ui/react-alert-dialog@1.1.9`, `@radix-ui/react-menu@2.1.9`, `@radix-ui/react-toolbar@1.1.5`

## 1.3.0

### Introduce new One Time Password Field primitive

This new primitive is designed to implement the common design pattern for one-time password fields displayed as separate input fields for each character. This UI is deceptively complex to implement so that interactions follow user expectations. The new primitive handles all of this complexity for you, including:

- Keyboard navigation mimicking the behavior of a single input field
- Overriding values on paste
- Password manager autofill support
- Input validation for numeric and alphanumeric values
- Auto-submit on completion
- Focus management
- Hidden input to provide a single value to form data

This API is currently unstable, and we hope you'll help us test it out! Import the primitive using the `unstable_` prefix.

```tsx
import { unstable_OneTimePasswordField as OneTimePasswordField } from 'radix-ui';

export function Verify() {
  return (
    <OneTimePasswordField.Root>
      <OneTimePasswordField.Input />
      <OneTimePasswordField.Input />
      <OneTimePasswordField.Input />
      <OneTimePasswordField.Input />
      <OneTimePasswordField.Input />
      <OneTimePasswordField.Input />
      <OneTimePasswordField.HiddenInput />
    </OneTimePasswordField.Root>
  );
}
```

### Other updates

- Updated dependencies: `@radix-ui/react-collection@1.1.4`, `@radix-ui/react-use-controllable-state@1.2.0`, `@radix-ui/react-navigation-menu@1.2.7`, `@radix-ui/react-dropdown-menu@2.1.8`, `@radix-ui/react-context-menu@2.2.8`, `@radix-ui/react-roving-focus@1.1.4`, `@radix-ui/react-toggle-group@1.1.4`, `@radix-ui/react-collapsible@1.1.5`, `@radix-ui/react-radio-group@1.3.0`, `@radix-ui/react-hover-card@1.1.8`, `@radix-ui/react-accordion@1.2.5`, `@radix-ui/react-checkbox@1.2.0`, `@radix-ui/react-menubar@1.1.8`, `@radix-ui/react-popover@1.1.8`, `@radix-ui/react-tooltip@1.2.1`, `@radix-ui/react-dialog@1.1.8`, `@radix-ui/react-select@2.2.0`, `@radix-ui/react-switch@1.2.0`, `@radix-ui/react-toggle@1.1.4`, `@radix-ui/react-toast@1.2.8`, `@radix-ui/react-tabs@1.1.5`, `@radix-ui/react-one-time-password-field@0.1.0`, `@radix-ui/react-visually-hidden@1.2.0`, `@radix-ui/react-primitive@2.1.0`, `@radix-ui/react-slider@1.3.0`, `@radix-ui/react-menu@2.1.8`, `@radix-ui/react-toolbar@1.1.4`, `@radix-ui/react-alert-dialog@1.1.8`, `@radix-ui/react-accessible-icon@1.1.4`, `@radix-ui/react-arrow@1.1.4`, `@radix-ui/react-aspect-ratio@1.1.4`, `@radix-ui/react-avatar@1.1.5`, `@radix-ui/react-dismissable-layer@1.1.7`, `@radix-ui/react-focus-scope@1.1.4`, `@radix-ui/react-form@0.1.4`, `@radix-ui/react-label@2.1.4`, `@radix-ui/react-popper@1.2.4`, `@radix-ui/react-portal@1.1.6`, `@radix-ui/react-progress@1.1.4`, `@radix-ui/react-scroll-area@1.2.5`, `@radix-ui/react-separator@1.1.4`
