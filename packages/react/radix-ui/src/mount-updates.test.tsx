import * as React from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as RadixUI from './index';

type PrimitiveName = keyof typeof RadixUI;

const ROW_COUNT = 100;
const UPDATE_DEPTH_ERROR = 'Maximum update depth exceeded';

/**
 * Primitives that schedule a synchronous update when they mount, and so can
 * still exceed React's limit.
 *
 * Remove a primitive from this list once it's fixed. Don't add to it to get a
 * change passing: it means that mounting the primitive now renders it twice.
 */
const KNOWN_FAILURES = new Set<PrimitiveName>([
  'Accordion',
  'Avatar',
  'Checkbox',
  'Menubar',
  'NavigationMenu',
  'RadioGroup',
  'ScrollArea',
  'Select',
  'Slider',
  'Switch',
  'Tabs',
  'ToggleGroup',
  'Toolbar',
  'unstable_OneTimePasswordField',
]);

/**
 * Every primitive as it first appears on a page, before any interaction.
 * Overlays are closed, but include their content.
 */
const primitives: Record<PrimitiveName, React.ReactElement> = {
  AccessibleIcon: (
    <RadixUI.AccessibleIcon.Root label="Label">
      <svg />
    </RadixUI.AccessibleIcon.Root>
  ),
  Accordion: (
    <RadixUI.Accordion.Root type="single" collapsible>
      <RadixUI.Accordion.Item value="item">
        <RadixUI.Accordion.Header>
          <RadixUI.Accordion.Trigger>Trigger</RadixUI.Accordion.Trigger>
        </RadixUI.Accordion.Header>
        <RadixUI.Accordion.Content>Content</RadixUI.Accordion.Content>
      </RadixUI.Accordion.Item>
    </RadixUI.Accordion.Root>
  ),
  AlertDialog: (
    <RadixUI.AlertDialog.Root>
      <RadixUI.AlertDialog.Trigger>Trigger</RadixUI.AlertDialog.Trigger>
      <RadixUI.AlertDialog.Portal>
        <RadixUI.AlertDialog.Overlay />
        <RadixUI.AlertDialog.Content>
          <RadixUI.AlertDialog.Title>Title</RadixUI.AlertDialog.Title>
          <RadixUI.AlertDialog.Description>Description</RadixUI.AlertDialog.Description>
          <RadixUI.AlertDialog.Cancel>Cancel</RadixUI.AlertDialog.Cancel>
        </RadixUI.AlertDialog.Content>
      </RadixUI.AlertDialog.Portal>
    </RadixUI.AlertDialog.Root>
  ),
  AspectRatio: <RadixUI.AspectRatio.Root>Content</RadixUI.AspectRatio.Root>,
  Avatar: (
    <RadixUI.Avatar.Root>
      <RadixUI.Avatar.Image src="/avatar.png" alt="" />
      <RadixUI.Avatar.Fallback>Fallback</RadixUI.Avatar.Fallback>
    </RadixUI.Avatar.Root>
  ),
  Checkbox: (
    <RadixUI.Checkbox.Root>
      <RadixUI.Checkbox.Indicator />
    </RadixUI.Checkbox.Root>
  ),
  // The content's element stays mounted while it's closed, so cover both states.
  Collapsible: (
    <>
      <RadixUI.Collapsible.Root>
        <RadixUI.Collapsible.Trigger>Trigger</RadixUI.Collapsible.Trigger>
        <RadixUI.Collapsible.Content>Content</RadixUI.Collapsible.Content>
      </RadixUI.Collapsible.Root>
      <RadixUI.Collapsible.Root defaultOpen>
        <RadixUI.Collapsible.Trigger>Trigger</RadixUI.Collapsible.Trigger>
        <RadixUI.Collapsible.Content>Content</RadixUI.Collapsible.Content>
      </RadixUI.Collapsible.Root>
    </>
  ),
  ContextMenu: (
    <RadixUI.ContextMenu.Root>
      <RadixUI.ContextMenu.Trigger>Trigger</RadixUI.ContextMenu.Trigger>
      <RadixUI.ContextMenu.Portal>
        <RadixUI.ContextMenu.Content>
          <RadixUI.ContextMenu.Item>Item</RadixUI.ContextMenu.Item>
        </RadixUI.ContextMenu.Content>
      </RadixUI.ContextMenu.Portal>
    </RadixUI.ContextMenu.Root>
  ),
  Dialog: (
    <RadixUI.Dialog.Root>
      <RadixUI.Dialog.Trigger>Trigger</RadixUI.Dialog.Trigger>
      <RadixUI.Dialog.Portal>
        <RadixUI.Dialog.Overlay />
        <RadixUI.Dialog.Content>
          <RadixUI.Dialog.Title>Title</RadixUI.Dialog.Title>
          <RadixUI.Dialog.Description>Description</RadixUI.Dialog.Description>
        </RadixUI.Dialog.Content>
      </RadixUI.Dialog.Portal>
    </RadixUI.Dialog.Root>
  ),
  Direction: <RadixUI.Direction.Provider dir="ltr">Content</RadixUI.Direction.Provider>,
  DropdownMenu: (
    <RadixUI.DropdownMenu.Root>
      <RadixUI.DropdownMenu.Trigger>Trigger</RadixUI.DropdownMenu.Trigger>
      <RadixUI.DropdownMenu.Portal>
        <RadixUI.DropdownMenu.Content>
          <RadixUI.DropdownMenu.Item>Item</RadixUI.DropdownMenu.Item>
        </RadixUI.DropdownMenu.Content>
      </RadixUI.DropdownMenu.Portal>
    </RadixUI.DropdownMenu.Root>
  ),
  Form: (
    <RadixUI.Form.Root>
      <RadixUI.Form.Field name="field">
        <RadixUI.Form.Label>Label</RadixUI.Form.Label>
        <RadixUI.Form.Control required />
        <RadixUI.Form.Message match="valueMissing">Message</RadixUI.Form.Message>
      </RadixUI.Form.Field>
    </RadixUI.Form.Root>
  ),
  HoverCard: (
    <RadixUI.HoverCard.Root>
      <RadixUI.HoverCard.Trigger>Trigger</RadixUI.HoverCard.Trigger>
      <RadixUI.HoverCard.Portal>
        <RadixUI.HoverCard.Content>Content</RadixUI.HoverCard.Content>
      </RadixUI.HoverCard.Portal>
    </RadixUI.HoverCard.Root>
  ),
  Label: <RadixUI.Label.Root>Label</RadixUI.Label.Root>,
  Menubar: (
    <RadixUI.Menubar.Root>
      <RadixUI.Menubar.Menu>
        <RadixUI.Menubar.Trigger>Trigger</RadixUI.Menubar.Trigger>
        <RadixUI.Menubar.Portal>
          <RadixUI.Menubar.Content>
            <RadixUI.Menubar.Item>Item</RadixUI.Menubar.Item>
          </RadixUI.Menubar.Content>
        </RadixUI.Menubar.Portal>
      </RadixUI.Menubar.Menu>
    </RadixUI.Menubar.Root>
  ),
  NavigationMenu: (
    <RadixUI.NavigationMenu.Root>
      <RadixUI.NavigationMenu.List>
        <RadixUI.NavigationMenu.Item>
          <RadixUI.NavigationMenu.Trigger>Trigger</RadixUI.NavigationMenu.Trigger>
          <RadixUI.NavigationMenu.Content>Content</RadixUI.NavigationMenu.Content>
        </RadixUI.NavigationMenu.Item>
      </RadixUI.NavigationMenu.List>
      <RadixUI.NavigationMenu.Viewport />
    </RadixUI.NavigationMenu.Root>
  ),
  Popover: (
    <RadixUI.Popover.Root>
      <RadixUI.Popover.Trigger>Trigger</RadixUI.Popover.Trigger>
      <RadixUI.Popover.Portal>
        <RadixUI.Popover.Content>Content</RadixUI.Popover.Content>
      </RadixUI.Popover.Portal>
    </RadixUI.Popover.Root>
  ),
  Portal: <RadixUI.Portal.Root>Content</RadixUI.Portal.Root>,
  Progress: (
    <RadixUI.Progress.Root value={50}>
      <RadixUI.Progress.Indicator />
    </RadixUI.Progress.Root>
  ),
  RadioGroup: (
    <RadixUI.RadioGroup.Root>
      <RadixUI.RadioGroup.Item value="item">
        <RadixUI.RadioGroup.Indicator />
      </RadixUI.RadioGroup.Item>
    </RadixUI.RadioGroup.Root>
  ),
  ScrollArea: (
    <RadixUI.ScrollArea.Root>
      <RadixUI.ScrollArea.Viewport>Content</RadixUI.ScrollArea.Viewport>
      <RadixUI.ScrollArea.Scrollbar orientation="vertical">
        <RadixUI.ScrollArea.Thumb />
      </RadixUI.ScrollArea.Scrollbar>
    </RadixUI.ScrollArea.Root>
  ),
  Select: (
    <RadixUI.Select.Root>
      <RadixUI.Select.Trigger>
        <RadixUI.Select.Value placeholder="Placeholder" />
      </RadixUI.Select.Trigger>
      <RadixUI.Select.Portal>
        <RadixUI.Select.Content>
          <RadixUI.Select.Viewport>
            <RadixUI.Select.Item value="item">
              <RadixUI.Select.ItemText>Item</RadixUI.Select.ItemText>
            </RadixUI.Select.Item>
          </RadixUI.Select.Viewport>
        </RadixUI.Select.Content>
      </RadixUI.Select.Portal>
    </RadixUI.Select.Root>
  ),
  Separator: <RadixUI.Separator.Root />,
  Slider: (
    <RadixUI.Slider.Root>
      <RadixUI.Slider.Track>
        <RadixUI.Slider.Range />
      </RadixUI.Slider.Track>
      <RadixUI.Slider.Thumb />
    </RadixUI.Slider.Root>
  ),
  Slot: (
    <RadixUI.Slot.Root>
      <button type="button">Button</button>
    </RadixUI.Slot.Root>
  ),
  Switch: (
    <RadixUI.Switch.Root>
      <RadixUI.Switch.Thumb />
    </RadixUI.Switch.Root>
  ),
  Tabs: (
    <RadixUI.Tabs.Root defaultValue="tab">
      <RadixUI.Tabs.List>
        <RadixUI.Tabs.Trigger value="tab">Trigger</RadixUI.Tabs.Trigger>
      </RadixUI.Tabs.List>
      <RadixUI.Tabs.Content value="tab">Content</RadixUI.Tabs.Content>
    </RadixUI.Tabs.Root>
  ),
  Toast: (
    <RadixUI.Toast.Provider>
      <RadixUI.Toast.Root open={false}>
        <RadixUI.Toast.Title>Title</RadixUI.Toast.Title>
      </RadixUI.Toast.Root>
      <RadixUI.Toast.Viewport />
    </RadixUI.Toast.Provider>
  ),
  Toggle: <RadixUI.Toggle.Root>Toggle</RadixUI.Toggle.Root>,
  ToggleGroup: (
    <RadixUI.ToggleGroup.Root type="single">
      <RadixUI.ToggleGroup.Item value="item">Item</RadixUI.ToggleGroup.Item>
    </RadixUI.ToggleGroup.Root>
  ),
  Toolbar: (
    <RadixUI.Toolbar.Root>
      <RadixUI.Toolbar.Button>Button</RadixUI.Toolbar.Button>
    </RadixUI.Toolbar.Root>
  ),
  Tooltip: (
    <RadixUI.Tooltip.Provider>
      <RadixUI.Tooltip.Root>
        <RadixUI.Tooltip.Trigger>Trigger</RadixUI.Tooltip.Trigger>
        <RadixUI.Tooltip.Portal>
          <RadixUI.Tooltip.Content>Content</RadixUI.Tooltip.Content>
        </RadixUI.Tooltip.Portal>
      </RadixUI.Tooltip.Root>
    </RadixUI.Tooltip.Provider>
  ),
  VisuallyHidden: <RadixUI.VisuallyHidden.Root>Content</RadixUI.VisuallyHidden.Root>,
  unstable_DismissableLayer: (
    <RadixUI.unstable_DismissableLayer.Provider>Content</RadixUI.unstable_DismissableLayer.Provider>
  ),
  unstable_OneTimePasswordField: (
    <RadixUI.unstable_OneTimePasswordField.Root>
      <RadixUI.unstable_OneTimePasswordField.Input />
      <RadixUI.unstable_OneTimePasswordField.HiddenInput />
    </RadixUI.unstable_OneTimePasswordField.Root>
  ),
  unstable_PasswordToggleField: (
    <RadixUI.unstable_PasswordToggleField.Root>
      <RadixUI.unstable_PasswordToggleField.Input />
      <RadixUI.unstable_PasswordToggleField.Toggle>
        Toggle
      </RadixUI.unstable_PasswordToggleField.Toggle>
    </RadixUI.unstable_PasswordToggleField.Root>
  ),
};

/**
 * Adds one row per commit from an effect. When a row schedules a synchronous
 * update as it mounts (setting state from a callback ref or a layout effect),
 * React runs that update and the next row's effect without a break in between,
 * and throws after about 50 commits. Mounting every row at once doesn't throw.
 */
function GrowingList({ children }: { children: React.ReactElement }) {
  const [rowCount, setRowCount] = React.useState(1);
  React.useEffect(() => {
    if (rowCount < ROW_COUNT) {
      setRowCount(rowCount + 1);
    }
  }, [rowCount]);

  return Array.from({ length: rowCount }, (_, index) => (
    <div key={index} data-testid="row">
      {children}
    </div>
  ));
}

// Regression tests for https://github.com/radix-ui/primitives/issues/4339 and
// https://github.com/radix-ui/primitives/issues/4477
describe('mounting primitives in a list that grows from an effect', () => {
  beforeEach(() => {
    // React also warns about the list itself, since each row comes from an
    // effect. That happens with any element, and doesn't throw.
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  for (const [name, element] of Object.entries(primitives)) {
    if (KNOWN_FAILURES.has(name as PrimitiveName)) {
      it(`${name} exceeds the update depth limit (known failure)`, () => {
        expect(
          () => render(<GrowingList>{element}</GrowingList>),
          `\`${name}\` no longer exceeds the limit. Remove it from \`KNOWN_FAILURES\`.`,
        ).toThrow(UPDATE_DEPTH_ERROR);
      });
    } else {
      it(`${name} does not exceed the update depth limit`, () => {
        const { getAllByTestId } = render(<GrowingList>{element}</GrowingList>);
        expect(getAllByTestId('row')).toHaveLength(ROW_COUNT);
      });
    }
  }
});
