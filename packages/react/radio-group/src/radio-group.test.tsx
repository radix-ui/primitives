import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { axe } from 'vitest-axe';
import type { RenderResult } from '@testing-library/react';
import { cleanup, render, fireEvent, screen, act, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as RadioGroup from './radio-group';
import { afterEach, describe, it, beforeEach, vi, expect } from 'vitest';

const RADIO_ROLE = 'radio';
const INDICATOR_TEST_ID = 'radio-indicator';

global.ResizeObserver = class ResizeObserver {
  cb: any;
  constructor(cb: any) {
    this.cb = cb;
  }
  observe() {
    this.cb([{ borderBoxSize: { inlineSize: 0, blockSize: 0 } }]);
  }
  unobserve() {}
  disconnect() {}
};

const VALUES = ['1', '2', '3'];
const LABELS: Record<string, string> = { '1': 'cat', '2': 'dog', '3': 'rabbit' };

function ClassicRadioGroup(props: React.ComponentProps<typeof RadioGroup.Root>) {
  return (
    <RadioGroup.Root aria-label="pets" {...props}>
      {VALUES.map((value) => (
        <RadioGroup.Item key={value} value={value} aria-label={LABELS[value]}>
          <RadioGroup.Indicator data-testid={`${INDICATOR_TEST_ID}-${value}`} />
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}

function describeRadio(target: EventTarget) {
  const radio = target as HTMLInputElement;
  return `${radio.value} ${radio.checked ? 'checked' : 'unchecked'}`;
}

function ComposableRadioGroup(props: React.ComponentProps<typeof RadioGroup.Root>) {
  return (
    <RadioGroup.Root aria-label="pets" {...props}>
      {VALUES.map((value) => (
        <RadioGroup.ItemProvider key={value} value={value}>
          <RadioGroup.ItemTrigger aria-label={LABELS[value]}>
            <RadioGroup.Indicator data-testid={`${INDICATOR_TEST_ID}-${value}`} />
          </RadioGroup.ItemTrigger>
          <RadioGroup.ItemBubbleInput />
        </RadioGroup.ItemProvider>
      ))}
    </RadioGroup.Root>
  );
}

describe('RadioGroup', () => {
  afterEach(cleanup);

  describe('given a default RadioGroup', () => {
    let rendered: RenderResult;
    beforeEach(() => {
      rendered = render(<ClassicRadioGroup />);
    });

    it('should have no accessibility violations', async () => {
      expect(await axe(rendered.container)).toHaveNoViolations();
    });

    it('should render all items unchecked', () => {
      const radios = screen.getAllByRole(RADIO_ROLE);
      expect(radios).toHaveLength(3);
      radios.forEach((radio) => expect(radio).toHaveAttribute('aria-checked', 'false'));
    });

    it('should check an item and show its indicator when clicked', async () => {
      const radios = screen.getAllByRole(RADIO_ROLE);
      await act(async () => fireEvent.click(radios[0]!));

      expect(radios[0]).toHaveAttribute('aria-checked', 'true');
      expect(screen.queryByTestId(`${INDICATOR_TEST_ID}-1`)).toBeVisible();
    });

    it('should move selection to another item', async () => {
      const radios = screen.getAllByRole(RADIO_ROLE);
      await act(async () => fireEvent.click(radios[0]!));
      await act(async () => fireEvent.click(radios[1]!));

      expect(radios[0]).toHaveAttribute('aria-checked', 'false');
      expect(radios[1]).toHaveAttribute('aria-checked', 'true');
      expect(screen.queryByTestId(`${INDICATOR_TEST_ID}-1`)).not.toBeInTheDocument();
      expect(screen.queryByTestId(`${INDICATOR_TEST_ID}-2`)).toBeVisible();
    });

    it('should not uncheck an item when clicked again', async () => {
      const radios = screen.getAllByRole(RADIO_ROLE);
      await act(async () => fireEvent.click(radios[0]!));
      await act(async () => fireEvent.click(radios[0]!));

      expect(radios[0]).toHaveAttribute('aria-checked', 'true');
      expect(screen.queryByTestId(`${INDICATOR_TEST_ID}-1`)).toBeVisible();
    });
  });

  describe('given a RadioGroup with `defaultValue`', () => {
    it('should render the matching item checked', () => {
      render(<ClassicRadioGroup defaultValue="2" />);
      const radios = screen.getAllByRole(RADIO_ROLE);
      expect(radios[1]).toHaveAttribute('aria-checked', 'true');
      expect(screen.queryByTestId(`${INDICATOR_TEST_ID}-2`)).toBeVisible();
    });
  });

  describe('given a disabled RadioGroup', () => {
    let rendered: RenderResult;
    const onValueChange = vi.fn();
    beforeEach(() => {
      onValueChange.mockReset();
      rendered = render(<ClassicRadioGroup disabled onValueChange={onValueChange} />);
    });

    it('should have no accessibility violations', async () => {
      expect(await axe(rendered.container)).toHaveNoViolations();
    });

    it('should not check an item when clicked', async () => {
      const radios = screen.getAllByRole(RADIO_ROLE);
      await act(async () => fireEvent.click(radios[0]!));
      expect(radios[0]).toHaveAttribute('aria-checked', 'false');
      expect(onValueChange).not.toHaveBeenCalled();
    });
  });

  describe('given a RadioGroup with a disabled item', () => {
    const onValueChange = vi.fn();
    beforeEach(() => {
      onValueChange.mockReset();
      render(
        <RadioGroup.Root aria-label="pets" onValueChange={onValueChange}>
          <RadioGroup.Item value="1" aria-label="cat">
            <RadioGroup.Indicator data-testid={`${INDICATOR_TEST_ID}-1`} />
          </RadioGroup.Item>
          <RadioGroup.Item value="2" aria-label="dog" disabled>
            <RadioGroup.Indicator data-testid={`${INDICATOR_TEST_ID}-2`} />
          </RadioGroup.Item>
        </RadioGroup.Root>,
      );
    });

    it('should not check the disabled item when clicked', async () => {
      const radios = screen.getAllByRole(RADIO_ROLE);
      await act(async () => fireEvent.click(radios[1]!));
      expect(radios[1]).toHaveAttribute('aria-checked', 'false');
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it('should still allow checking an enabled item', async () => {
      const radios = screen.getAllByRole(RADIO_ROLE);
      await act(async () => fireEvent.click(radios[0]!));
      expect(radios[0]).toHaveAttribute('aria-checked', 'true');
      expect(onValueChange).toHaveBeenCalledWith('1');
    });
  });

  describe('given a controlled RadioGroup', () => {
    const onValueChange = vi.fn();

    function ControlledRadioGroup() {
      const [value, setValue] = React.useState<string | null>(null);
      const [blockChange, setBlockChange] = React.useState(false);
      return (
        <div>
          <RadioGroup.Root
            aria-label="pets"
            value={value}
            onValueChange={(next) => {
              onValueChange(next);
              if (!blockChange) setValue(next);
            }}
          >
            {VALUES.map((v) => (
              <RadioGroup.Item key={v} value={v} aria-label={LABELS[v]}>
                <RadioGroup.Indicator data-testid={`${INDICATOR_TEST_ID}-${v}`} />
              </RadioGroup.Item>
            ))}
          </RadioGroup.Root>
          <button type="button" onClick={() => setBlockChange((prev) => !prev)}>
            {blockChange ? 'Unblock' : 'Block'}
          </button>
        </div>
      );
    }

    beforeEach(() => {
      onValueChange.mockReset();
      render(<ControlledRadioGroup />);
    });

    it('should call `onValueChange` with the clicked value', async () => {
      const radios = screen.getAllByRole(RADIO_ROLE);
      await act(async () => fireEvent.click(radios[2]!));
      expect(onValueChange).toHaveBeenCalledWith('3');
      expect(radios[2]).toHaveAttribute('aria-checked', 'true');
    });

    it('should not change selection unless controlled state updates', async () => {
      const radios = screen.getAllByRole(RADIO_ROLE);
      await act(async () => fireEvent.click(screen.getByText('Block')));
      await act(async () => fireEvent.click(radios[0]!));
      expect(onValueChange).toHaveBeenCalledWith('1');
      expect(radios[0]).toHaveAttribute('aria-checked', 'false');
      expect(screen.queryByTestId(`${INDICATOR_TEST_ID}-1`)).not.toBeInTheDocument();
    });
  });

  describe('given a controlled RadioGroup that is reset to `null`', () => {
    function ResettableRadioGroup() {
      const [value, setValue] = React.useState<string | null>('2');
      return (
        <div>
          <RadioGroup.Root aria-label="pets" value={value} onValueChange={setValue}>
            {VALUES.map((v) => (
              <RadioGroup.Item key={v} value={v} aria-label={LABELS[v]}>
                <RadioGroup.Indicator data-testid={`${INDICATOR_TEST_ID}-${v}`} />
              </RadioGroup.Item>
            ))}
          </RadioGroup.Root>
          <button type="button" onClick={() => setValue(null)}>
            Reset
          </button>
        </div>
      );
    }

    beforeEach(() => {
      render(<ResettableRadioGroup />);
    });

    it('should uncheck every item and hide indicators when value becomes `null`', async () => {
      const radios = screen.getAllByRole(RADIO_ROLE);
      expect(radios[1]).toHaveAttribute('aria-checked', 'true');
      expect(screen.queryByTestId(`${INDICATOR_TEST_ID}-2`)).toBeVisible();

      await act(async () => fireEvent.click(screen.getByText('Reset')));

      radios.forEach((radio) => expect(radio).toHaveAttribute('aria-checked', 'false'));
      expect(screen.queryByTestId(`${INDICATOR_TEST_ID}-2`)).not.toBeInTheDocument();
    });

    it('should allow selecting a new value after being reset', async () => {
      const radios = screen.getAllByRole(RADIO_ROLE);
      await act(async () => fireEvent.click(screen.getByText('Reset')));
      await act(async () => fireEvent.click(radios[0]!));

      expect(radios[0]).toHaveAttribute('aria-checked', 'true');
      expect(screen.queryByTestId(`${INDICATOR_TEST_ID}-1`)).toBeVisible();
    });
  });

  describe('keyboard navigation', () => {
    describe('deferred roving focus selection', () => {
      beforeEach(() => {
        vi.useFakeTimers();
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      it('should check the next item when an arrow key is released before deferred focus runs', () => {
        render(<ClassicRadioGroup />);
        const radios = screen.getAllByRole(RADIO_ROLE);

        act(() => {
          radios[0]!.focus();
        });
        act(() => {
          fireEvent.keyDown(radios[0]!, { key: 'ArrowDown' });
          fireEvent.keyUp(radios[0]!, { key: 'ArrowDown' });
        });
        act(() => {
          vi.runAllTimers();
        });

        expect(document.activeElement).toBe(radios[1]);
        expect(radios[1]).toHaveAttribute('aria-checked', 'true');
        expect(screen.queryByTestId(`${INDICATOR_TEST_ID}-2`)).toBeVisible();
      });

      it('should check the next item while an arrow key stays held', () => {
        render(<ClassicRadioGroup />);
        const radios = screen.getAllByRole(RADIO_ROLE);

        act(() => {
          radios[0]!.focus();
        });
        act(() => {
          fireEvent.keyDown(radios[0]!, { key: 'ArrowDown' });
          vi.runAllTimers();
        });

        expect(document.activeElement).toBe(radios[1]);
        expect(radios[1]).toHaveAttribute('aria-checked', 'true');
        expect(screen.queryByTestId(`${INDICATOR_TEST_ID}-2`)).toBeVisible();

        act(() => {
          fireEvent.keyUp(radios[1]!, { key: 'ArrowDown' });
        });

        expect(document.activeElement).toBe(radios[1]);
        expect(radios[1]).toHaveAttribute('aria-checked', 'true');
      });

      it('should wrap selection across repeated quick and held arrow presses', () => {
        render(<ClassicRadioGroup />);
        const radios = screen.getAllByRole(RADIO_ROLE);

        act(() => {
          radios[0]!.focus();
        });

        act(() => {
          fireEvent.keyDown(radios[0]!, { key: 'ArrowDown' });
          fireEvent.keyUp(radios[0]!, { key: 'ArrowDown' });
          vi.runAllTimers();
        });
        expect(document.activeElement).toBe(radios[1]);
        expect(radios[1]).toHaveAttribute('aria-checked', 'true');

        act(() => {
          fireEvent.keyDown(radios[1]!, { key: 'ArrowDown' });
          vi.runAllTimers();
          fireEvent.keyUp(radios[2]!, { key: 'ArrowDown' });
        });
        expect(document.activeElement).toBe(radios[2]);
        expect(radios[2]).toHaveAttribute('aria-checked', 'true');
        expect(radios[1]).toHaveAttribute('aria-checked', 'false');

        act(() => {
          fireEvent.keyDown(radios[2]!, { key: 'ArrowDown' });
          fireEvent.keyUp(radios[2]!, { key: 'ArrowDown' });
          vi.runAllTimers();
        });
        expect(document.activeElement).toBe(radios[0]);
        expect(radios[0]).toHaveAttribute('aria-checked', 'true');
        expect(radios[2]).toHaveAttribute('aria-checked', 'false');

        act(() => {
          fireEvent.keyDown(radios[0]!, { key: 'ArrowUp' });
          fireEvent.keyUp(radios[0]!, { key: 'ArrowUp' });
          vi.runAllTimers();
        });
        expect(document.activeElement).toBe(radios[2]);
        expect(radios[2]).toHaveAttribute('aria-checked', 'true');
        expect(radios[0]).toHaveAttribute('aria-checked', 'false');
      });

      it('should not check a radio in another group when a keyup handler focuses it after a held arrow press', () => {
        const onGroupAChange = vi.fn();
        const onGroupBChange = vi.fn();
        const groupBSecondRef = React.createRef<HTMLButtonElement>();

        render(
          <div>
            <RadioGroup.Root
              aria-label="group a"
              onValueChange={onGroupAChange}
              onKeyUp={(event) => {
                if (event.key === 'ArrowUp') {
                  groupBSecondRef.current?.focus();
                }
              }}
            >
              <RadioGroup.Item value="a1" aria-label="a1">
                <RadioGroup.Indicator />
              </RadioGroup.Item>
              <RadioGroup.Item value="a2" aria-label="a2">
                <RadioGroup.Indicator />
              </RadioGroup.Item>
            </RadioGroup.Root>
            <RadioGroup.Root aria-label="group b" onValueChange={onGroupBChange}>
              <RadioGroup.Item value="b1" aria-label="b1">
                <RadioGroup.Indicator />
              </RadioGroup.Item>
              <RadioGroup.Item ref={groupBSecondRef} value="b2" aria-label="b2">
                <RadioGroup.Indicator />
              </RadioGroup.Item>
            </RadioGroup.Root>
          </div>,
        );

        const groupARadio1 = screen.getByRole(RADIO_ROLE, { name: 'a1' });
        const groupARadio2 = screen.getByRole(RADIO_ROLE, { name: 'a2' });
        const groupBRadio2 = screen.getByRole(RADIO_ROLE, { name: 'b2' });

        act(() => {
          groupARadio2.focus();
        });
        act(() => {
          fireEvent.keyDown(groupARadio2, { key: 'ArrowUp' });
          vi.runAllTimers();
        });

        expect(document.activeElement).toBe(groupARadio1);
        expect(groupARadio1).toHaveAttribute('aria-checked', 'true');
        expect(onGroupAChange).toHaveBeenCalledWith('a1');

        act(() => {
          fireEvent.keyUp(groupARadio1, { key: 'ArrowUp' });
        });

        expect(document.activeElement).toBe(groupBRadio2);
        expect(groupBRadio2).toHaveAttribute('aria-checked', 'false');
        expect(onGroupBChange).not.toHaveBeenCalled();
      });

      it('should not check a radio in another group when a keyup handler focuses it before deferred focus runs', () => {
        const onGroupAChange = vi.fn();
        const onGroupBChange = vi.fn();
        const groupBSecondRef = React.createRef<HTMLButtonElement>();

        render(
          <div>
            <RadioGroup.Root
              aria-label="group a"
              onValueChange={onGroupAChange}
              onKeyUp={(event) => {
                if (event.key === 'ArrowUp') {
                  groupBSecondRef.current?.focus();
                }
              }}
            >
              <RadioGroup.Item value="a1" aria-label="a1">
                <RadioGroup.Indicator />
              </RadioGroup.Item>
              <RadioGroup.Item value="a2" aria-label="a2">
                <RadioGroup.Indicator />
              </RadioGroup.Item>
            </RadioGroup.Root>
            <RadioGroup.Root aria-label="group b" onValueChange={onGroupBChange}>
              <RadioGroup.Item value="b1" aria-label="b1">
                <RadioGroup.Indicator />
              </RadioGroup.Item>
              <RadioGroup.Item ref={groupBSecondRef} value="b2" aria-label="b2">
                <RadioGroup.Indicator />
              </RadioGroup.Item>
            </RadioGroup.Root>
          </div>,
        );

        const groupARadio1 = screen.getByRole(RADIO_ROLE, { name: 'a1' });
        const groupARadio2 = screen.getByRole(RADIO_ROLE, { name: 'a2' });
        const groupBRadio2 = screen.getByRole(RADIO_ROLE, { name: 'b2' });

        act(() => {
          groupARadio2.focus();
        });
        act(() => {
          fireEvent.keyDown(groupARadio2, { key: 'ArrowUp' });
          fireEvent.keyUp(groupARadio2, { key: 'ArrowUp' });
        });

        expect(document.activeElement).toBe(groupBRadio2);
        expect(groupBRadio2).toHaveAttribute('aria-checked', 'false');
        expect(onGroupAChange).not.toHaveBeenCalled();
        expect(onGroupBChange).not.toHaveBeenCalled();

        act(() => {
          vi.runAllTimers();
        });

        expect(document.activeElement).toBe(groupARadio1);
        expect(groupARadio1).toHaveAttribute('aria-checked', 'true');
        expect(onGroupAChange).toHaveBeenCalledWith('a1');
        expect(groupBRadio2).toHaveAttribute('aria-checked', 'false');
        expect(onGroupBChange).not.toHaveBeenCalled();
      });

      it('should not check the End target when ArrowDown is followed immediately by End before timers drain', () => {
        render(<ClassicRadioGroup />);
        const radios = screen.getAllByRole(RADIO_ROLE);

        act(() => {
          radios[0]!.focus();
        });
        act(() => {
          fireEvent.keyDown(radios[0]!, { key: 'ArrowDown' });
          fireEvent.keyDown(radios[0]!, { key: 'End' });
        });
        act(() => {
          vi.runAllTimers();
        });

        expect(radios[1]).toHaveAttribute('aria-checked', 'true');
        expect(document.activeElement).toBe(radios[2]);
        expect(radios[2]).toHaveAttribute('aria-checked', 'false');
      });

      it('should move focus on End and Home without checking the focused item', () => {
        render(<ClassicRadioGroup />);
        const radios = screen.getAllByRole(RADIO_ROLE);

        act(() => {
          radios[0]!.focus();
        });
        act(() => {
          fireEvent.keyDown(radios[0]!, { key: 'End' });
          fireEvent.keyUp(radios[0]!, { key: 'End' });
          vi.runAllTimers();
        });

        expect(document.activeElement).toBe(radios[2]);
        expect(radios[0]).toHaveAttribute('aria-checked', 'false');
        expect(radios[1]).toHaveAttribute('aria-checked', 'false');
        expect(radios[2]).toHaveAttribute('aria-checked', 'false');

        act(() => {
          fireEvent.keyDown(radios[2]!, { key: 'Home' });
          fireEvent.keyUp(radios[2]!, { key: 'Home' });
          vi.runAllTimers();
        });

        expect(document.activeElement).toBe(radios[0]);
        expect(radios[0]).toHaveAttribute('aria-checked', 'false');
        expect(radios[1]).toHaveAttribute('aria-checked', 'false');
        expect(radios[2]).toHaveAttribute('aria-checked', 'false');
      });

      it('should not check an item on arrow navigation when consumer `onFocus` prevents default', () => {
        const onValueChange = vi.fn();
        render(
          <RadioGroup.Root aria-label="pets" onValueChange={onValueChange}>
            <RadioGroup.Item value="1" aria-label="cat">
              <RadioGroup.Indicator data-testid={`${INDICATOR_TEST_ID}-1`} />
            </RadioGroup.Item>
            <RadioGroup.Item value="2" aria-label="dog" onFocus={(event) => event.preventDefault()}>
              <RadioGroup.Indicator data-testid={`${INDICATOR_TEST_ID}-2`} />
            </RadioGroup.Item>
            <RadioGroup.Item value="3" aria-label="rabbit">
              <RadioGroup.Indicator data-testid={`${INDICATOR_TEST_ID}-3`} />
            </RadioGroup.Item>
          </RadioGroup.Root>,
        );
        const radios = screen.getAllByRole(RADIO_ROLE);

        act(() => {
          radios[0]!.focus();
        });
        act(() => {
          fireEvent.keyDown(radios[0]!, { key: 'ArrowDown' });
          fireEvent.keyUp(radios[0]!, { key: 'ArrowDown' });
          vi.runAllTimers();
        });

        expect(document.activeElement).toBe(radios[1]);
        expect(radios[1]).toHaveAttribute('aria-checked', 'false');
        expect(onValueChange).not.toHaveBeenCalled();
      });

      it('should not check another item synchronously focused by a consumer `onFocus` handler', () => {
        const onValueChange = vi.fn();
        const onThirdRadioClick = vi.fn();
        const thirdRadioRef = React.createRef<HTMLButtonElement>();
        render(
          <RadioGroup.Root aria-label="pets" onValueChange={onValueChange}>
            <RadioGroup.Item value="1" aria-label="cat">
              <RadioGroup.Indicator data-testid={`${INDICATOR_TEST_ID}-1`} />
            </RadioGroup.Item>
            <RadioGroup.Item
              value="2"
              aria-label="dog"
              onFocus={() => {
                thirdRadioRef.current?.focus();
              }}
            >
              <RadioGroup.Indicator data-testid={`${INDICATOR_TEST_ID}-2`} />
            </RadioGroup.Item>
            <RadioGroup.Item
              ref={thirdRadioRef}
              value="3"
              aria-label="rabbit"
              onClick={onThirdRadioClick}
            >
              <RadioGroup.Indicator data-testid={`${INDICATOR_TEST_ID}-3`} />
            </RadioGroup.Item>
          </RadioGroup.Root>,
        );
        const radios = screen.getAllByRole(RADIO_ROLE);

        act(() => {
          radios[0]!.focus();
        });
        act(() => {
          fireEvent.keyDown(radios[0]!, { key: 'ArrowDown' });
          vi.runAllTimers();
          fireEvent.keyUp(radios[2]!, { key: 'ArrowDown' });
        });

        expect(document.activeElement).toBe(radios[2]);
        expect(radios[2]).toHaveAttribute('aria-checked', 'false');
        expect(onThirdRadioClick).not.toHaveBeenCalled();
        expect(onValueChange).not.toHaveBeenCalledWith('3');
      });

      it('should not move focus or check a subsequently focused item at a non-looping boundary', () => {
        render(<ClassicRadioGroup loop={false} />);
        const radios = screen.getAllByRole(RADIO_ROLE);

        act(() => {
          radios[2]!.focus();
        });
        act(() => {
          fireEvent.keyDown(radios[2]!, { key: 'ArrowDown' });
          vi.runAllTimers();
          fireEvent.keyUp(radios[2]!, { key: 'ArrowDown' });
        });

        expect(document.activeElement).toBe(radios[2]);
        expect(radios[2]).toHaveAttribute('aria-checked', 'false');

        act(() => {
          radios[0]!.focus();
        });

        expect(document.activeElement).toBe(radios[0]);
        expect(radios[0]).toHaveAttribute('aria-checked', 'false');
      });

      it('should ignore arrow keys pressed with a modifier key', () => {
        render(<ClassicRadioGroup />);
        const radios = screen.getAllByRole(RADIO_ROLE);

        act(() => {
          radios[0]!.focus();
        });
        act(() => {
          fireEvent.keyDown(radios[0]!, { key: 'ArrowDown', ctrlKey: true });
          fireEvent.keyUp(radios[0]!, { key: 'ArrowDown', ctrlKey: true });
          vi.runAllTimers();
        });

        expect(document.activeElement).toBe(radios[0]);
        expect(radios[0]).toHaveAttribute('aria-checked', 'false');
        expect(radios[1]).toHaveAttribute('aria-checked', 'false');
        expect(radios[2]).toHaveAttribute('aria-checked', 'false');
      });

      it('should advance focus and selection one item at a time inside an open shadow root', () => {
        const onValueChange = vi.fn();
        const host = document.createElement('div');
        document.body.appendChild(host);
        const shadowRoot = host.attachShadow({ mode: 'open' });
        const container = document.createElement('div');
        shadowRoot.appendChild(container);

        try {
          render(
            <RadioGroup.Root aria-label="pets" defaultValue="1" onValueChange={onValueChange}>
              {VALUES.map((value) => (
                <RadioGroup.Item key={value} value={value} aria-label={LABELS[value]}>
                  <RadioGroup.Indicator data-testid={`${INDICATOR_TEST_ID}-${value}`} />
                </RadioGroup.Item>
              ))}
            </RadioGroup.Root>,
            { container },
          );

          const radios = Array.from(
            shadowRoot.querySelectorAll<HTMLButtonElement>('[role="radio"]'),
          );
          expect(radios).toHaveLength(3);

          act(() => {
            radios[0]!.focus();
          });
          act(() => {
            fireEvent.keyDown(radios[0]!, { key: 'ArrowDown' });
            fireEvent.keyUp(radios[0]!, { key: 'ArrowDown' });
            vi.runAllTimers();
          });

          expect(shadowRoot.activeElement).toBe(radios[1]);
          expect(radios[1]).toHaveAttribute('aria-checked', 'true');
          expect(radios[2]).toHaveAttribute('aria-checked', 'false');
          expect(onValueChange).toHaveBeenCalledTimes(1);
          expect(onValueChange).toHaveBeenCalledWith('2');

          act(() => {
            fireEvent.keyDown(radios[1]!, { key: 'ArrowDown' });
            fireEvent.keyUp(radios[1]!, { key: 'ArrowDown' });
            vi.runAllTimers();
          });

          expect(shadowRoot.activeElement).toBe(radios[2]);
          expect(radios[2]).toHaveAttribute('aria-checked', 'true');
          expect(onValueChange).toHaveBeenCalledTimes(2);
          expect(onValueChange).toHaveBeenLastCalledWith('3');
        } finally {
          cleanup();
          host.remove();
        }
      });
    });

    it('should move to the next and previous items with left and right arrows in a vertical group', async () => {
      render(<ClassicRadioGroup orientation="vertical" defaultValue="1" />);
      const radios = screen.getAllByRole(RADIO_ROLE);

      await act(async () => radios[0]!.focus());
      await act(async () => {
        fireEvent.keyDown(radios[0]!, { key: 'ArrowRight' });
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(document.activeElement).toBe(radios[1]);
      expect(radios[1]).toHaveAttribute('aria-checked', 'true');

      await act(async () => {
        fireEvent.keyDown(radios[1]!, { key: 'ArrowLeft' });
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(document.activeElement).toBe(radios[0]);
      expect(radios[0]).toHaveAttribute('aria-checked', 'true');
    });

    it('should move to the next and previous items with up and down arrows in a horizontal group', async () => {
      render(<ClassicRadioGroup orientation="horizontal" defaultValue="1" />);
      const radios = screen.getAllByRole(RADIO_ROLE);

      await act(async () => radios[0]!.focus());
      await act(async () => {
        fireEvent.keyDown(radios[0]!, { key: 'ArrowDown' });
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(document.activeElement).toBe(radios[1]);
      expect(radios[1]).toHaveAttribute('aria-checked', 'true');

      await act(async () => {
        fireEvent.keyDown(radios[1]!, { key: 'ArrowUp' });
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(document.activeElement).toBe(radios[0]);
      expect(radios[0]).toHaveAttribute('aria-checked', 'true');
    });

    it('should keep `aria-orientation` and `data-orientation` when `orientation` is set', () => {
      render(<ClassicRadioGroup orientation="vertical" />);
      const group = screen.getByRole('radiogroup');
      const radios = screen.getAllByRole(RADIO_ROLE);

      expect(group).toHaveAttribute('aria-orientation', 'vertical');
      expect(group).toHaveAttribute('data-orientation', 'vertical');
      radios.forEach((radio) => {
        expect(radio).toHaveAttribute('data-orientation', 'vertical');
      });
    });

    it('should not check an item that receives focus without arrow navigation', async () => {
      render(<ClassicRadioGroup />);
      const radios = screen.getAllByRole(RADIO_ROLE);

      await act(async () => radios[1]!.focus());

      expect(radios[1]).toHaveAttribute('aria-checked', 'false');
    });

    it('should not check an item on Enter key', async () => {
      render(<ClassicRadioGroup />);
      const radios = screen.getAllByRole(RADIO_ROLE);
      await act(async () => radios[0]!.focus());
      await act(async () => fireEvent.keyDown(radios[0]!, { key: 'Enter' }));
      expect(radios[0]).toHaveAttribute('aria-checked', 'false');
    });

    it('should call a consumer `onKeyDown` handler passed to an item', async () => {
      const onKeyDown = vi.fn();
      render(
        <RadioGroup.Root aria-label="pets">
          {VALUES.map((value) => (
            <RadioGroup.Item
              key={value}
              value={value}
              aria-label={LABELS[value]}
              onKeyDown={onKeyDown}
            >
              <RadioGroup.Indicator data-testid={`${INDICATOR_TEST_ID}-${value}`} />
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>,
      );
      const radios = screen.getAllByRole(RADIO_ROLE);
      await act(async () => radios[0]!.focus());
      await act(async () => fireEvent.keyDown(radios[0]!, { key: 'Enter' }));
      expect(onKeyDown).toHaveBeenCalledTimes(1);
    });
  });

  describe('when the document regains focus after the group background was clicked', () => {
    it('should keep focus on the group instead of moving it to the checked item', async () => {
      const user = userEvent.setup();
      render(<ClassicRadioGroup defaultValue="2" />);
      const group = screen.getByRole('radiogroup');

      await user.click(group);
      fireEvent.blur(group);
      fireEvent.focus(group);

      expect(group).toHaveFocus();
    });

    it('should focus the checked item when tabbing into the group afterwards', async () => {
      const user = userEvent.setup();
      render(
        <>
          <input aria-label="before" />
          <ClassicRadioGroup defaultValue="2" />
        </>,
      );
      const group = screen.getByRole('radiogroup');

      await user.click(group);
      fireEvent.blur(group);
      fireEvent.focus(group);
      act(() => screen.getByLabelText('before').focus());
      await user.tab();

      expect(screen.getByRole(RADIO_ROLE, { name: LABELS['2'] })).toHaveFocus();
    });
  });

  describe('given an uncontrolled RadioGroup in a form', () => {
    it('should bubble a change event with the selected value', () => {
      const onChange = vi.fn();
      render(
        <form onChange={(event) => onChange((event.target as unknown as HTMLInputElement).value)}>
          <ClassicRadioGroup name="pet" />
        </form>,
      );

      const radios = screen.getAllByRole(RADIO_ROLE);
      act(() => fireEvent.click(radios[1]!));
      expect(onChange).toHaveBeenCalledWith('2');
    });

    // regression test for https://github.com/radix-ui/primitives/issues/3265
    it('should not trigger a clickable ancestor `onClick` when the value is set programmatically', () => {
      const onParentClick = vi.fn();
      const onChange = vi.fn();

      function App({ value }: { value: string | null }) {
        return (
          <form onChange={(event) => onChange((event.target as unknown as HTMLInputElement).value)}>
            <div onClick={onParentClick}>
              <RadioGroup.Root aria-label="pets" name="pet" value={value} onValueChange={() => {}}>
                {VALUES.map((v) => (
                  <RadioGroup.Item key={v} value={v} aria-label={LABELS[v]}>
                    <RadioGroup.Indicator data-testid={`${INDICATOR_TEST_ID}-${v}`} />
                  </RadioGroup.Item>
                ))}
              </RadioGroup.Root>
            </div>
          </form>
        );
      }

      const { rerender } = render(<App value={null} />);
      act(() => rerender(<App value="2" />));
      expect(onParentClick).not.toHaveBeenCalled();
      // the form should still be notified of the change
      expect(onChange).toHaveBeenCalledWith('2');
    });

    it('should trigger a clickable ancestor `onClick` on a real user click', () => {
      const onParentClick = vi.fn();
      render(
        <form>
          <div onClick={onParentClick}>
            <ClassicRadioGroup name="pet" />
          </div>
        </form>,
      );
      const radios = screen.getAllByRole(RADIO_ROLE);
      act(() => fireEvent.click(radios[0]!));
      expect(onParentClick).toHaveBeenCalledTimes(1);
    });

    // regression test for https://github.com/radix-ui/primitives/issues/3265
    it('should not trigger a clickable ancestor `onClick` on a programmatic change after re-selecting the checked radio', () => {
      const onParentClick = vi.fn();

      function App({ value }: { value: string }) {
        return (
          <form>
            <div onClick={onParentClick}>
              <RadioGroup.Root aria-label="pets" name="pet" value={value} onValueChange={() => {}}>
                {VALUES.map((v) => (
                  <RadioGroup.Item key={v} value={v} aria-label={LABELS[v]}>
                    <RadioGroup.Indicator data-testid={`${INDICATOR_TEST_ID}-${v}`} />
                  </RadioGroup.Item>
                ))}
              </RadioGroup.Root>
            </div>
          </form>
        );
      }

      const { rerender } = render(<App value="1" />);
      const radios = screen.getAllByRole(RADIO_ROLE);
      // user clicks the already-selected radio (value stays "1", no change)
      act(() => fireEvent.click(radios[0]!));
      onParentClick.mockClear();
      // subsequent programmatic value change
      act(() => rerender(<App value="2" />));
      expect(onParentClick).not.toHaveBeenCalled();
    });

    it('should trigger a clickable ancestor `onClick` for a user click that the controlled parent ignores', () => {
      const onParentClick = vi.fn();
      const onFormChange = vi.fn();
      render(
        <form onChange={(event) => onFormChange(describeRadio(event.target))}>
          <div onClick={onParentClick}>
            <ClassicRadioGroup name="pet" value="1" onValueChange={() => {}} />
          </div>
        </form>,
      );

      const radios = screen.getAllByRole(RADIO_ROLE);
      act(() => fireEvent.click(radios[1]!));

      expect(radios[1]).toHaveAttribute('aria-checked', 'false');
      expect(onParentClick).toHaveBeenCalledTimes(1);
      expect(onFormChange).not.toHaveBeenCalled();
    });

    it('should trigger a clickable ancestor `onClick` once and notify the form when the controlled parent applies the value after a timeout', async () => {
      const onParentClick = vi.fn();
      const onFormChange = vi.fn();
      function DelayedApp() {
        const [value, setValue] = React.useState('1');
        return (
          <form onChange={(event) => onFormChange(describeRadio(event.target))}>
            <div onClick={onParentClick}>
              <ClassicRadioGroup
                name="pet"
                value={value}
                onValueChange={(nextValue) => {
                  setTimeout(() => setValue(nextValue));
                }}
              />
            </div>
          </form>
        );
      }

      render(<DelayedApp />);
      const radios = screen.getAllByRole(RADIO_ROLE);
      act(() => fireEvent.click(radios[1]!));
      await act(() => new Promise((resolve) => setTimeout(resolve)));

      expect(radios[1]).toHaveAttribute('aria-checked', 'true');
      expect(onParentClick).toHaveBeenCalledTimes(1);
      expect(onFormChange).toHaveBeenCalledWith('2 checked');
    });

    it('should trigger a clickable ancestor `onClick` once and notify the form when the controlled parent applies the value in a transition', async () => {
      const onParentClick = vi.fn();
      const onFormChange = vi.fn();
      function TransitionApp() {
        const [value, setValue] = React.useState('1');
        return (
          <form onChange={(event) => onFormChange(describeRadio(event.target))}>
            <div onClick={onParentClick}>
              <ClassicRadioGroup
                name="pet"
                value={value}
                onValueChange={(nextValue) => {
                  React.startTransition(() => setValue(nextValue));
                }}
              />
            </div>
          </form>
        );
      }

      render(<TransitionApp />);
      const radios = screen.getAllByRole(RADIO_ROLE);
      await act(async () => fireEvent.click(radios[1]!));

      expect(radios[1]).toHaveAttribute('aria-checked', 'true');
      expect(onParentClick).toHaveBeenCalledTimes(1);
      expect(onFormChange).toHaveBeenCalledWith('2 checked');
    });

    it('should trigger a clickable ancestor `onClick` once and notify the form when the controlled parent applies a different value than requested', () => {
      const onParentClick = vi.fn();
      const onFormChange = vi.fn();
      function CoercingApp() {
        const [value, setValue] = React.useState('1');
        return (
          <form onChange={(event) => onFormChange(describeRadio(event.target))}>
            <div onClick={onParentClick}>
              <ClassicRadioGroup
                name="pet"
                value={value}
                onValueChange={(nextValue) => setValue(nextValue === '2' ? '3' : nextValue)}
              />
            </div>
          </form>
        );
      }

      render(<CoercingApp />);
      const radios = screen.getAllByRole(RADIO_ROLE);
      act(() => fireEvent.click(radios[1]!));

      expect(radios[1]).toHaveAttribute('aria-checked', 'false');
      expect(radios[2]).toHaveAttribute('aria-checked', 'true');
      expect(onParentClick).toHaveBeenCalledTimes(1);
      expect(onFormChange).toHaveBeenCalledWith('3 checked');
      expect(onFormChange).not.toHaveBeenCalledWith('2 checked');
    });

    it('should not notify the form when propagation is stopped on the trigger and the controlled parent applies the value later', async () => {
      const onParentClick = vi.fn();
      const onFormChange = vi.fn();
      function DelayedApp() {
        const [value, setValue] = React.useState('1');
        return (
          <form onChange={(event) => onFormChange(describeRadio(event.target))}>
            <div onClick={onParentClick}>
              <RadioGroup.Root
                aria-label="pets"
                name="pet"
                value={value}
                onValueChange={(nextValue) => {
                  setTimeout(() => setValue(nextValue));
                }}
              >
                {VALUES.map((v) => (
                  <RadioGroup.Item
                    key={v}
                    value={v}
                    aria-label={LABELS[v]}
                    onClick={(event) => event.stopPropagation()}
                  >
                    <RadioGroup.Indicator data-testid={`${INDICATOR_TEST_ID}-${v}`} />
                  </RadioGroup.Item>
                ))}
              </RadioGroup.Root>
            </div>
          </form>
        );
      }

      render(<DelayedApp />);
      const radios = screen.getAllByRole(RADIO_ROLE);
      act(() => fireEvent.click(radios[1]!));
      await act(() => new Promise((resolve) => setTimeout(resolve)));

      expect(radios[1]).toHaveAttribute('aria-checked', 'true');
      expect(onParentClick).not.toHaveBeenCalled();
      expect(onFormChange).not.toHaveBeenCalledWith('2 checked');
    });

    // regression test for https://github.com/radix-ui/primitives/issues/1982
    it('should not re-select the previously checked radio when another is clicked programmatically via a ref', () => {
      function App() {
        const aRef = React.useRef<HTMLButtonElement>(null);
        const bRef = React.useRef<HTMLButtonElement>(null);
        return (
          <form>
            <RadioGroup.Root aria-label="pets" name="pet" defaultValue="1">
              <div onClick={() => aRef.current?.click()}>
                <RadioGroup.Item ref={aRef} value="1" aria-label={LABELS['1']}>
                  <RadioGroup.Indicator data-testid={`${INDICATOR_TEST_ID}-1`} />
                </RadioGroup.Item>
              </div>
              <div onClick={() => bRef.current?.click()}>
                <RadioGroup.Item ref={bRef} value="2" aria-label={LABELS['2']}>
                  <RadioGroup.Indicator data-testid={`${INDICATOR_TEST_ID}-2`} />
                </RadioGroup.Item>
              </div>
            </RadioGroup.Root>
          </form>
        );
      }

      render(<App />);
      const radios = screen.getAllByRole(RADIO_ROLE);
      expect(radios[0]).toHaveAttribute('aria-checked', 'true');

      // Clicking the wrapper of the currently unchecked radio programmatically
      // clicks it. Deselecting the default radio must not bubble a click that
      // re-triggers the wrapper `onClick` and re-selects it.
      act(() => fireEvent.click(radios[1]!.parentElement!));
      expect(radios[0]).toHaveAttribute('aria-checked', 'false');
      expect(radios[1]).toHaveAttribute('aria-checked', 'true');
    });

    it('should expose the group as required for native validation', () => {
      const { container } = render(
        <form>
          <ClassicRadioGroup name="pet" required />
        </form>,
      );
      const form = container.querySelector('form')!;
      expect(form.checkValidity()).toBe(false);

      const radios = screen.getAllByRole(RADIO_ROLE);
      act(() => fireEvent.click(radios[0]!));
      expect(form.checkValidity()).toBe(true);
    });
  });

  describe('given a RadioGroup in a form that cancels its reset', () => {
    it('should keep its selection', async () => {
      const onValueChange = vi.fn();
      const { container } = render(
        <form onReset={(event) => event.preventDefault()}>
          <ClassicRadioGroup name="pet" defaultValue="1" onValueChange={onValueChange} />
          <button type="reset">Reset</button>
        </form>,
      );
      const form = container.querySelector('form')!;
      const radios = screen.getAllByRole(RADIO_ROLE);

      await act(async () => fireEvent.click(radios[1]!));
      expect(onValueChange).toHaveBeenCalledTimes(1);

      await act(async () => fireEvent.click(screen.getByText('Reset')));
      await act(() => new Promise((resolve) => setTimeout(resolve)));
      expect(radios[0]).toHaveAttribute('aria-checked', 'false');
      expect(radios[1]).toHaveAttribute('aria-checked', 'true');
      expect(new FormData(form).get('pet')).toBe('2');
      expect(onValueChange).toHaveBeenCalledTimes(1);
    });
  });

  describe('given a RadioGroup in a form that is reset', () => {
    describe('uncontrolled', () => {
      it('should restore its `defaultValue` selection when the form is reset', () => {
        render(
          <form>
            <ClassicRadioGroup name="pet" defaultValue="1" />
            <button type="reset">Reset</button>
          </form>,
        );

        const radios = screen.getAllByRole(RADIO_ROLE);
        expect(radios[0]).toHaveAttribute('aria-checked', 'true');

        act(() => fireEvent.click(radios[1]!));
        expect(radios[0]).toHaveAttribute('aria-checked', 'false');
        expect(radios[1]).toHaveAttribute('aria-checked', 'true');

        act(() => fireEvent.click(screen.getByText('Reset')));
        expect(radios[0]).toHaveAttribute('aria-checked', 'true');
        expect(radios[1]).toHaveAttribute('aria-checked', 'false');
      });

      it('should restore an empty selection when there is no `defaultValue`', () => {
        render(
          <form>
            <ClassicRadioGroup name="pet" />
            <button type="reset">Reset</button>
          </form>,
        );

        const radios = screen.getAllByRole(RADIO_ROLE);
        act(() => fireEvent.click(radios[1]!));
        expect(radios[1]).toHaveAttribute('aria-checked', 'true');

        act(() => fireEvent.click(screen.getByText('Reset')));
        radios.forEach((radio) => expect(radio).toHaveAttribute('aria-checked', 'false'));
      });
    });

    describe('controlled', () => {
      it('should restore its initial `value` selection when the form is reset', () => {
        function ControlledRadioGroup() {
          const [value, setValue] = React.useState<string | null>('1');
          return (
            <form>
              <RadioGroup.Root aria-label="pets" name="pet" value={value} onValueChange={setValue}>
                {VALUES.map((v) => (
                  <RadioGroup.Item key={v} value={v} aria-label={LABELS[v]}>
                    <RadioGroup.Indicator data-testid={`${INDICATOR_TEST_ID}-${v}`} />
                  </RadioGroup.Item>
                ))}
              </RadioGroup.Root>
              <button type="reset">Reset</button>
            </form>
          );
        }

        render(<ControlledRadioGroup />);

        const radios = screen.getAllByRole(RADIO_ROLE);
        expect(radios[0]).toHaveAttribute('aria-checked', 'true');

        act(() => fireEvent.click(radios[2]!));
        expect(radios[2]).toHaveAttribute('aria-checked', 'true');

        act(() => fireEvent.click(screen.getByText('Reset')));
        expect(radios[0]).toHaveAttribute('aria-checked', 'true');
        expect(radios[2]).toHaveAttribute('aria-checked', 'false');
      });
    });
  });

  describe('given a RadioGroup with external form association that is reset', () => {
    describe('uncontrolled', () => {
      it('should restore its `defaultValue` selection when the external form is reset', () => {
        render(
          <>
            <form id="radio-group-reset-form">
              <button type="reset">Reset</button>
            </form>
            <ClassicRadioGroup name="pet" form="radio-group-reset-form" defaultValue="1" />
          </>,
        );

        const radios = screen.getAllByRole(RADIO_ROLE);
        expect(radios[0]).toHaveAttribute('aria-checked', 'true');

        act(() => fireEvent.click(radios[2]!));
        expect(radios[2]).toHaveAttribute('aria-checked', 'true');

        act(() => fireEvent.click(screen.getByRole('button', { name: 'Reset' })));
        expect(radios[0]).toHaveAttribute('aria-checked', 'true');
        expect(radios[2]).toHaveAttribute('aria-checked', 'false');
      });
    });

    describe('controlled', () => {
      it('should restore its initial `value` selection when the external form is reset', () => {
        function ControlledRadioGroup() {
          const [value, setValue] = React.useState<string | null>('1');
          return (
            <>
              <form id="radio-group-reset-form">
                <button type="reset">Reset</button>
              </form>
              <RadioGroup.Root
                aria-label="pets"
                name="pet"
                form="radio-group-reset-form"
                value={value}
                onValueChange={setValue}
              >
                {VALUES.map((v) => (
                  <RadioGroup.Item key={v} value={v} aria-label={LABELS[v]}>
                    <RadioGroup.Indicator />
                  </RadioGroup.Item>
                ))}
              </RadioGroup.Root>
            </>
          );
        }

        render(<ControlledRadioGroup />);

        const radios = screen.getAllByRole(RADIO_ROLE);
        expect(radios[0]).toHaveAttribute('aria-checked', 'true');

        act(() => fireEvent.click(radios[1]!));
        expect(radios[1]).toHaveAttribute('aria-checked', 'true');

        act(() => fireEvent.click(screen.getByRole('button', { name: 'Reset' })));
        expect(radios[0]).toHaveAttribute('aria-checked', 'true');
        expect(radios[1]).toHaveAttribute('aria-checked', 'false');
      });
    });

    describe('rendered into a document from another window', () => {
      it('should restore its `defaultValue` selection when the external form is reset', () => {
        const iframe = document.createElement('iframe');
        document.body.append(iframe);
        const iframeBody = iframe.contentDocument!.body;

        const { unmount } = render(
          ReactDOM.createPortal(
            <>
              <form id="radio-group-reset-form">
                <button type="reset">Reset</button>
              </form>
              <ClassicRadioGroup name="pet" form="radio-group-reset-form" defaultValue="1" />
            </>,
            iframeBody,
          ),
        );
        // The iframe has its own globals, like a `window.open` popup
        expect(iframeBody.querySelector('form')).not.toBeInstanceOf(HTMLFormElement);

        const radios = within(iframeBody).getAllByRole(RADIO_ROLE);
        act(() => fireEvent.click(radios[2]!));
        expect(radios[2]).toHaveAttribute('aria-checked', 'true');

        act(() => fireEvent.click(within(iframeBody).getByRole('button', { name: 'Reset' })));
        expect(radios[0]).toHaveAttribute('aria-checked', 'true');
        expect(radios[2]).toHaveAttribute('aria-checked', 'false');

        unmount();
        iframe.remove();
      });
    });
  });

  describe('given an uncontrolled RadioGroup in a form with an action', () => {
    function ActionForm() {
      const [saved, formAction] = React.useActionState(
        (_previous: string | null, formData: FormData) => formData.get('pet') as string | null,
        null,
      );
      return (
        <form action={formAction}>
          <ClassicRadioGroup name="pet" defaultValue={saved ?? undefined} />
          <output data-testid="saved">{String(saved)}</output>
          <button type="submit">Save</button>
        </form>
      );
    }

    it('should keep the `defaultValue` saved by the action after the form resets', async () => {
      const { container } = render(<ActionForm />);
      const form = container.querySelector('form')!;
      const inputs = container.querySelectorAll<HTMLInputElement>('input[type="radio"]');

      const radios = screen.getAllByRole(RADIO_ROLE);
      await act(async () => fireEvent.click(radios[1]!));
      await act(async () => fireEvent.click(screen.getByText('Save')));
      await waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('2'));

      expect(radios[1]).toHaveAttribute('aria-checked', 'true');
      expect(inputs[1]!.checked).toBe(true);
      expect(new FormData(form).get('pet')).toBe('2');
    });

    it('should keep the `defaultValue` saved by each action after the form resets', async () => {
      const { container } = render(<ActionForm />);
      const form = container.querySelector('form')!;
      const inputs = container.querySelectorAll<HTMLInputElement>('input[type="radio"]');

      const radios = screen.getAllByRole(RADIO_ROLE);
      await act(async () => fireEvent.click(radios[1]!));
      await act(async () => fireEvent.click(screen.getByText('Save')));
      await waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('2'));

      await act(async () => fireEvent.click(radios[2]!));
      await act(async () => fireEvent.click(screen.getByText('Save')));
      await waitFor(() => expect(screen.getByTestId('saved')).toHaveTextContent('3'));

      expect(radios[1]).toHaveAttribute('aria-checked', 'false');
      expect(radios[2]).toHaveAttribute('aria-checked', 'true');
      expect(inputs[1]!.checked).toBe(false);
      expect(inputs[2]!.checked).toBe(true);
      expect(new FormData(form).get('pet')).toBe('3');
    });
  });

  describe('given an uncontrolled RadioGroup whose `defaultValue` changes', () => {
    function FormWithDefault({ defaultValue }: { defaultValue?: string }) {
      return (
        <form>
          <ClassicRadioGroup name="pet" defaultValue={defaultValue} />
        </form>
      );
    }

    it('should reset to the current `defaultValue`', async () => {
      const { rerender, container } = render(<FormWithDefault defaultValue="1" />);
      rerender(<FormWithDefault defaultValue="2" />);
      const form = container.querySelector('form')!;
      const inputs = container.querySelectorAll<HTMLInputElement>('input[type="radio"]');

      const radios = screen.getAllByRole(RADIO_ROLE);
      expect(radios[0]).toHaveAttribute('aria-checked', 'true');

      await act(async () => form.reset());
      expect(radios[0]).toHaveAttribute('aria-checked', 'false');
      expect(radios[1]).toHaveAttribute('aria-checked', 'true');
      expect(inputs[0]!.checked).toBe(false);
      expect(inputs[1]!.checked).toBe(true);
      expect(new FormData(form).get('pet')).toBe('2');
    });

    it('should reset to no selection when `defaultValue` is removed', async () => {
      const { rerender, container } = render(<FormWithDefault defaultValue="1" />);
      rerender(<FormWithDefault />);
      const form = container.querySelector('form')!;
      const inputs = container.querySelectorAll<HTMLInputElement>('input[type="radio"]');

      const radios = screen.getAllByRole(RADIO_ROLE);
      expect(radios[0]).toHaveAttribute('aria-checked', 'true');

      await act(async () => form.reset());
      radios.forEach((radio) => expect(radio).toHaveAttribute('aria-checked', 'false'));
      inputs.forEach((input) => expect(input.checked).toBe(false));
      expect(new FormData(form).get('pet')).toBeNull();
    });

    it('should reset the form value to the current `defaultValue` after the user selects it', async () => {
      const { rerender, container } = render(<FormWithDefault defaultValue="1" />);
      const form = container.querySelector('form')!;
      const inputs = container.querySelectorAll<HTMLInputElement>('input[type="radio"]');

      const radios = screen.getAllByRole(RADIO_ROLE);
      await act(async () => fireEvent.click(radios[1]!));
      rerender(<FormWithDefault defaultValue="2" />);
      expect(radios[1]).toHaveAttribute('aria-checked', 'true');

      await act(async () => form.reset());
      expect(radios[0]).toHaveAttribute('aria-checked', 'false');
      expect(radios[1]).toHaveAttribute('aria-checked', 'true');
      expect(inputs[0]!.checked).toBe(false);
      expect(inputs[1]!.checked).toBe(true);
      expect(new FormData(form).get('pet')).toBe('2');
    });

    it('should keep the form value when `defaultValue` changes after the form resets', async () => {
      const { rerender, container } = render(<FormWithDefault defaultValue="1" />);
      const form = container.querySelector('form')!;
      const inputs = container.querySelectorAll<HTMLInputElement>('input[type="radio"]');

      await act(async () => form.reset());
      await act(() => new Promise((resolve) => setTimeout(resolve)));
      rerender(<FormWithDefault defaultValue="2" />);

      const radios = screen.getAllByRole(RADIO_ROLE);
      expect(radios[0]).toHaveAttribute('aria-checked', 'true');
      expect(radios[1]).toHaveAttribute('aria-checked', 'false');
      expect(inputs[0]!.checked).toBe(true);
      expect(inputs[1]!.checked).toBe(false);
      expect(new FormData(form).get('pet')).toBe('1');
    });
  });

  describe('given a controlled RadioGroup in a form whose parent ignores the reset', () => {
    it('should keep the form value matching the selection', async () => {
      const { rerender, container } = render(
        <form>
          <ClassicRadioGroup name="pet" value="1" onValueChange={() => void 0} />
        </form>,
      );
      rerender(
        <form>
          <ClassicRadioGroup name="pet" value="2" onValueChange={() => void 0} />
        </form>,
      );
      const form = container.querySelector('form')!;
      const inputs = container.querySelectorAll<HTMLInputElement>('input[type="radio"]');

      await act(async () => form.reset());
      await act(() => new Promise((resolve) => setTimeout(resolve)));
      const radios = screen.getAllByRole(RADIO_ROLE);
      expect(radios[0]).toHaveAttribute('aria-checked', 'false');
      expect(radios[1]).toHaveAttribute('aria-checked', 'true');
      expect(inputs[0]!.checked).toBe(false);
      expect(inputs[1]!.checked).toBe(true);
      expect(new FormData(form).get('pet')).toBe('2');
    });

    it('should match the selection as soon as the code that resets the form finishes', async () => {
      const { rerender, container } = render(
        <form>
          <ClassicRadioGroup name="pet" value="1" onValueChange={() => void 0} />
        </form>,
      );
      rerender(
        <form>
          <ClassicRadioGroup name="pet" value="2" onValueChange={() => void 0} />
        </form>,
      );
      const form = container.querySelector('form')!;
      const inputs = container.querySelectorAll<HTMLInputElement>('input[type="radio"]');

      await act(async () => {
        form.reset();
        await Promise.resolve();
        expect(inputs[0]!.checked).toBe(false);
        expect(inputs[1]!.checked).toBe(true);
        expect(new FormData(form).get('pet')).toBe('2');
      });
    });
  });

  describe('given a controlled RadioGroup in a form that is submitted right after it resets', () => {
    it('should submit the selection when the parent ignores the reset', async () => {
      const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        return new FormData(event.currentTarget).get('pet');
      });
      const { rerender, container } = render(
        <form onSubmit={onSubmit}>
          <ClassicRadioGroup name="pet" value="1" onValueChange={() => void 0} />
        </form>,
      );
      rerender(
        <form onSubmit={onSubmit}>
          <ClassicRadioGroup name="pet" value="2" onValueChange={() => void 0} />
        </form>,
      );
      const form = container.querySelector('form')!;

      await act(async () => {
        form.reset();
        form.requestSubmit();
      });
      expect(screen.getAllByRole(RADIO_ROLE)[1]).toHaveAttribute('aria-checked', 'true');
      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(onSubmit).toHaveReturnedWith('2');
    });

    it('should submit the reset value when the parent accepts the reset', async () => {
      const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        return new FormData(event.currentTarget).get('pet');
      });
      function ControlledRadioGroup() {
        const [value, setValue] = React.useState<string | null>('1');
        return (
          <form onSubmit={onSubmit}>
            <ClassicRadioGroup name="pet" value={value} onValueChange={setValue} />
          </form>
        );
      }
      const { container } = render(<ControlledRadioGroup />);
      const form = container.querySelector('form')!;

      const radios = screen.getAllByRole(RADIO_ROLE);
      await act(async () => fireEvent.click(radios[1]!));
      expect(radios[1]).toHaveAttribute('aria-checked', 'true');

      await act(async () => {
        form.reset();
        form.requestSubmit();
      });
      expect(radios[0]).toHaveAttribute('aria-checked', 'true');
      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(onSubmit).toHaveReturnedWith('1');
    });

    it('should submit the reset value when the parent accepts the reset in a shadow root', async () => {
      const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        return new FormData(event.currentTarget).get('pet');
      });
      function ControlledRadioGroup() {
        const [value, setValue] = React.useState<string | null>('1');
        return (
          <form onSubmit={onSubmit}>
            <ClassicRadioGroup name="pet" value={value} onValueChange={setValue} />
          </form>
        );
      }
      const host = document.createElement('div');
      document.body.append(host);
      const container = document.createElement('div');
      host.attachShadow({ mode: 'open' }).append(container);
      const { unmount } = render(<ControlledRadioGroup />, { container });
      const form = container.querySelector('form')!;

      const radios = within(container).getAllByRole(RADIO_ROLE);
      await act(async () => fireEvent.click(radios[1]!));
      expect(radios[1]).toHaveAttribute('aria-checked', 'true');

      await act(async () => {
        form.reset();
        form.requestSubmit();
      });
      expect(radios[0]).toHaveAttribute('aria-checked', 'true');
      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(onSubmit).toHaveReturnedWith('1');

      unmount();
      host.remove();
    });

    it('should submit the reset value when the parent accepts the reset in an effect', async () => {
      // React warns that it can't flush the reset inside of an effect
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        return new FormData(event.currentTarget).get('pet');
      });
      function ControlledRadioGroup({ isDone }: { isDone: boolean }) {
        const formRef = React.useRef<HTMLFormElement>(null);
        const [value, setValue] = React.useState<string | null>('1');
        React.useEffect(() => {
          if (isDone) {
            formRef.current!.reset();
            formRef.current!.requestSubmit();
          }
        }, [isDone]);
        return (
          <form ref={formRef} onSubmit={onSubmit}>
            <ClassicRadioGroup name="pet" value={value} onValueChange={setValue} />
          </form>
        );
      }
      const { rerender } = render(<ControlledRadioGroup isDone={false} />);

      const radios = screen.getAllByRole(RADIO_ROLE);
      await act(async () => fireEvent.click(radios[1]!));
      expect(radios[1]).toHaveAttribute('aria-checked', 'true');

      await act(async () => rerender(<ControlledRadioGroup isDone />));
      expect(radios[0]).toHaveAttribute('aria-checked', 'true');
      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(onSubmit).toHaveReturnedWith('1');
      consoleError.mockRestore();
    });
  });

  describe('given a RadioGroup in a form whose default item mounts after another item is selected', () => {
    function ShippingForm(props: { isStandardShown: boolean }) {
      return (
        <form>
          <RadioGroup.Root aria-label="shipping" name="shipping" defaultValue="standard">
            <RadioGroup.Item value="express" aria-label="express" />
            {props.isStandardShown && <RadioGroup.Item value="standard" aria-label="standard" />}
          </RadioGroup.Root>
        </form>
      );
    }

    it('should keep the form value matching the selection', async () => {
      const { rerender, container } = render(<ShippingForm isStandardShown={false} />);
      const form = container.querySelector('form')!;

      await act(async () => fireEvent.click(screen.getByRole(RADIO_ROLE, { name: 'express' })));
      rerender(<ShippingForm isStandardShown />);
      const inputs = container.querySelectorAll<HTMLInputElement>('input[type="radio"]');
      expect(screen.getByRole(RADIO_ROLE, { name: 'express' })).toHaveAttribute(
        'aria-checked',
        'true',
      );
      expect(screen.getByRole(RADIO_ROLE, { name: 'standard' })).toHaveAttribute(
        'aria-checked',
        'false',
      );
      expect(inputs[0]!.checked).toBe(true);
      expect(inputs[1]!.checked).toBe(false);
      expect(new FormData(form).get('shipping')).toBe('express');
    });

    it('should reset to the default item', async () => {
      const { rerender, container } = render(<ShippingForm isStandardShown={false} />);
      const form = container.querySelector('form')!;

      await act(async () => fireEvent.click(screen.getByRole(RADIO_ROLE, { name: 'express' })));
      rerender(<ShippingForm isStandardShown />);
      const inputs = container.querySelectorAll<HTMLInputElement>('input[type="radio"]');

      await act(async () => form.reset());
      expect(screen.getByRole(RADIO_ROLE, { name: 'express' })).toHaveAttribute(
        'aria-checked',
        'false',
      );
      expect(screen.getByRole(RADIO_ROLE, { name: 'standard' })).toHaveAttribute(
        'aria-checked',
        'true',
      );
      expect(inputs[0]!.checked).toBe(false);
      expect(inputs[1]!.checked).toBe(true);
      expect(new FormData(form).get('shipping')).toBe('standard');
    });
  });

  describe('given a controlled RadioGroup with a `defaultValue` in a form', () => {
    it('should reset the form value to the value it was rendered with first', async () => {
      const { container } = render(
        <form>
          <ClassicRadioGroup name="pet" value="1" defaultValue="2" onValueChange={() => void 0} />
        </form>,
      );
      const form = container.querySelector('form')!;
      const inputs = container.querySelectorAll<HTMLInputElement>('input[type="radio"]');

      await act(async () => form.reset());
      const radios = screen.getAllByRole(RADIO_ROLE);
      expect(radios[0]).toHaveAttribute('aria-checked', 'true');
      expect(radios[1]).toHaveAttribute('aria-checked', 'false');
      expect(inputs[0]!.checked).toBe(true);
      expect(inputs[1]!.checked).toBe(false);
      expect(new FormData(form).get('pet')).toBe('1');
    });
  });
});

describe('Composable RadioGroup', () => {
  afterEach(cleanup);

  describe('given a default composable RadioGroup', () => {
    let rendered: RenderResult;
    beforeEach(() => {
      rendered = render(<ComposableRadioGroup />);
    });

    it('should have no accessibility violations', async () => {
      expect(await axe(rendered.container)).toHaveNoViolations();
    });

    it('should render all items unchecked', () => {
      const radios = screen.getAllByRole(RADIO_ROLE);
      expect(radios).toHaveLength(3);
      radios.forEach((radio) => expect(radio).toHaveAttribute('aria-checked', 'false'));
    });

    it('should check an item and show its indicator when clicked', async () => {
      const radios = screen.getAllByRole(RADIO_ROLE);
      await act(async () => fireEvent.click(radios[0]!));
      expect(radios[0]).toHaveAttribute('aria-checked', 'true');
      expect(screen.queryByTestId(`${INDICATOR_TEST_ID}-1`)).toBeVisible();
    });
  });

  describe('given a composable RadioGroup in a form', () => {
    it('should bubble a change event with the selected value', () => {
      const onChange = vi.fn();
      render(
        <form onChange={(event) => onChange((event.target as unknown as HTMLInputElement).value)}>
          <ComposableRadioGroup name="pet" />
        </form>,
      );

      const radios = screen.getAllByRole(RADIO_ROLE);
      act(() => fireEvent.click(radios[2]!));
      expect(onChange).toHaveBeenCalledWith('3');
    });

    it('should not bubble to the form when propagation is stopped on the trigger', () => {
      const onChange = vi.fn();
      render(
        <form onChange={(event) => onChange((event.target as unknown as HTMLInputElement).value)}>
          <RadioGroup.Root aria-label="pets" name="pet">
            {VALUES.map((value) => (
              <RadioGroup.ItemProvider key={value} value={value}>
                <RadioGroup.ItemTrigger
                  aria-label={LABELS[value]}
                  onClick={(event) => event.stopPropagation()}
                >
                  <RadioGroup.Indicator />
                </RadioGroup.ItemTrigger>
                <RadioGroup.ItemBubbleInput />
              </RadioGroup.ItemProvider>
            ))}
          </RadioGroup.Root>
        </form>,
      );

      const radios = screen.getAllByRole(RADIO_ROLE);
      act(() => fireEvent.click(radios[0]!));
      // selection still happens locally
      expect(radios[0]).toHaveAttribute('aria-checked', 'true');
      // but the change does not reach the form
      expect(onChange).not.toHaveBeenCalled();
    });
  });
});

describe('RadioGroup.Root', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <RadioGroup.Root
        defaultValue="one"
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <RadioGroup.Item value="one" />
      </RadioGroup.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root).toHaveClass('custom-class');
    expect(root.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(root);

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLDivElement>();
    const onClick = vi.fn();

    render(
      <RadioGroup.Root
        defaultValue="one"
        asChild
        ref={ref}
        data-testid="root"
        className="custom-class"
        style={{ outlineColor: 'rgb(1, 2, 3)' }}
        onClick={onClick}
      >
        <article>
          <RadioGroup.Item value="one" />
        </article>
      </RadioGroup.Root>,
    );

    const root = screen.getByTestId('root');
    expect(root.tagName).toBe('ARTICLE');
    expect(root).toHaveAttribute('role', 'radiogroup');
    expect(root).toHaveClass('custom-class');
    expect(root.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(root);

    fireEvent.click(root);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('RadioGroup.Item', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <RadioGroup.Root defaultValue="one">
        <RadioGroup.Item
          value="one"
          ref={ref}
          data-testid="item"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <RadioGroup.Indicator />
        </RadioGroup.Item>
      </RadioGroup.Root>,
    );

    const item = screen.getByTestId('item');
    expect(item).toHaveClass('custom-class');
    expect(item.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(item);

    fireEvent.click(item);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <RadioGroup.Root defaultValue="one">
        <RadioGroup.Item
          value="one"
          asChild
          ref={ref}
          data-testid="item"
          className="custom-class"
          style={{ outlineColor: 'rgb(1, 2, 3)' }}
          onClick={onClick}
        >
          <button type="button">
            <RadioGroup.Indicator />
          </button>
        </RadioGroup.Item>
      </RadioGroup.Root>,
    );

    const item = screen.getByTestId('item');
    expect(item.tagName).toBe('BUTTON');
    expect(item).toHaveAttribute('role', 'radio');
    expect(item).toHaveAttribute('aria-checked', 'true');
    expect(item).toHaveAttribute('data-state', 'checked');
    expect(item).toHaveClass('custom-class');
    expect(item.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(item);

    fireEvent.click(item);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('RadioGroup.ItemTrigger', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <RadioGroup.Root defaultValue="one">
        <RadioGroup.ItemProvider value="one">
          <RadioGroup.ItemTrigger
            ref={ref}
            data-testid="item-trigger"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <RadioGroup.Indicator />
          </RadioGroup.ItemTrigger>
        </RadioGroup.ItemProvider>
      </RadioGroup.Root>,
    );

    const trigger = screen.getByTestId('item-trigger');
    expect(trigger).toHaveClass('custom-class');
    expect(trigger.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(trigger);

    fireEvent.click(trigger);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <RadioGroup.Root defaultValue="one">
        <RadioGroup.ItemProvider value="one">
          <RadioGroup.ItemTrigger
            asChild
            ref={ref}
            data-testid="item-trigger"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <button type="button">
              <RadioGroup.Indicator />
            </button>
          </RadioGroup.ItemTrigger>
        </RadioGroup.ItemProvider>
      </RadioGroup.Root>,
    );

    const trigger = screen.getByTestId('item-trigger');
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger).toHaveAttribute('role', 'radio');
    expect(trigger).toHaveAttribute('data-state', 'checked');
    expect(trigger).toHaveClass('custom-class');
    expect(trigger.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(trigger);

    fireEvent.click(trigger);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('RadioGroup.Indicator', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <RadioGroup.Root defaultValue="one">
        <RadioGroup.Item value="one">
          <RadioGroup.Indicator
            ref={ref}
            data-testid="indicator"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          />
        </RadioGroup.Item>
      </RadioGroup.Root>,
    );

    const indicator = screen.getByTestId('indicator');
    expect(indicator).toHaveClass('custom-class');
    expect(indicator.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(indicator);

    fireEvent.click(indicator);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLSpanElement>();
    const onClick = vi.fn();

    render(
      <RadioGroup.Root defaultValue="one">
        <RadioGroup.Item value="one">
          <RadioGroup.Indicator
            asChild
            ref={ref}
            data-testid="indicator"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <article />
          </RadioGroup.Indicator>
        </RadioGroup.Item>
      </RadioGroup.Root>,
    );

    const indicator = screen.getByTestId('indicator');
    expect(indicator.tagName).toBe('ARTICLE');
    expect(indicator).toHaveAttribute('data-state', 'checked');
    expect(indicator).toHaveClass('custom-class');
    expect(indicator.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(indicator);

    fireEvent.click(indicator);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('RadioGroup.ItemBubbleInput', () => {
  afterEach(cleanup);

  it('spreads props it does not consume onto the element it renders', () => {
    const ref = React.createRef<HTMLInputElement>();
    const onClick = vi.fn();

    render(
      <RadioGroup.Root defaultValue="one">
        <RadioGroup.ItemProvider value="one">
          <RadioGroup.ItemBubbleInput
            ref={ref}
            data-testid="bubble-input"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          />
        </RadioGroup.ItemProvider>
      </RadioGroup.Root>,
    );

    const input = screen.getByTestId('bubble-input');
    expect(input).toHaveClass('custom-class');
    expect(input.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(input);

    // The input is visually hidden, so a real user never clicks it. The part
    // composes `onClick` to swallow the synthetic clicks it dispatches at
    // forms, and that composition is exactly where a consumer's handler could
    // get dropped.
    fireEvent.click(input);
    expect(onClick).toHaveBeenCalled();
  });

  it('forwards props to the child element when `asChild` is set', () => {
    const ref = React.createRef<HTMLInputElement>();
    const onClick = vi.fn();

    render(
      <RadioGroup.Root defaultValue="one">
        <RadioGroup.ItemProvider value="one">
          <RadioGroup.ItemBubbleInput
            asChild
            ref={ref}
            data-testid="bubble-input"
            className="custom-class"
            style={{ outlineColor: 'rgb(1, 2, 3)' }}
            onClick={onClick}
          >
            <input />
          </RadioGroup.ItemBubbleInput>
        </RadioGroup.ItemProvider>
      </RadioGroup.Root>,
    );

    const input = screen.getByTestId('bubble-input');
    expect(input.tagName).toBe('INPUT');
    expect(input).toHaveAttribute('type', 'radio');
    expect(input).toHaveAttribute('aria-hidden', 'true');
    expect(input).toHaveClass('custom-class');
    expect(input.style.outlineColor).toBe('rgb(1, 2, 3)');
    expect(ref.current).toBe(input);

    fireEvent.click(input);
    expect(onClick).toHaveBeenCalled();
  });
});

describe('given a RadioGroup outside of a form', () => {
  afterEach(cleanup);

  // Regression test for https://github.com/radix-ui/primitives/issues/4339
  it('should mount in a single commit', () => {
    let commitCount = 0;
    render(
      <React.Profiler
        id="radio-group"
        onRender={() => {
          commitCount++;
        }}
      >
        <RadioGroup.Root defaultValue="1">
          <RadioGroup.Item value="1">
            <RadioGroup.Indicator />
          </RadioGroup.Item>
          <RadioGroup.Item value="2">
            <RadioGroup.Indicator />
          </RadioGroup.Item>
        </RadioGroup.Root>
      </React.Profiler>,
    );
    expect(commitCount).toBe(1);
  });

  it('should match the size of the trigger when an item renders a bubble input', () => {
    const offsetWidth = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(16);
    const offsetHeight = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(18);
    render(
      <RadioGroup.Root>
        <RadioGroup.ItemProvider value="1">
          <RadioGroup.ItemTrigger />
          <RadioGroup.ItemBubbleInput data-testid="bubble-input" />
        </RadioGroup.ItemProvider>
      </RadioGroup.Root>,
    );
    const input = screen.getByTestId('bubble-input');
    expect(input.style.width).toBe('16px');
    expect(input.style.height).toBe('18px');
    offsetWidth.mockRestore();
    offsetHeight.mockRestore();
  });

  it('should submit and reset with a form it is associated with later', async () => {
    const FormTest = ({ form }: { form?: string }) => (
      <>
        <form id="external-form" data-testid="form" />
        <RadioGroup.Root name="choice" form={form} defaultValue="1">
          <RadioGroup.Item value="1" aria-label="One" />
          <RadioGroup.Item value="2" aria-label="Two" />
        </RadioGroup.Root>
      </>
    );
    const { rerender } = render(<FormTest />);
    const form = screen.getByTestId<HTMLFormElement>('form');
    fireEvent.click(screen.getByRole('radio', { name: 'Two' }));
    expect(new FormData(form).get('choice')).toBe(null);

    rerender(<FormTest form="external-form" />);
    expect(new FormData(form).get('choice')).toBe('2');

    act(() => form.reset());
    await waitFor(() => {
      expect(screen.getByRole('radio', { name: 'One' })).toHaveAttribute('aria-checked', 'true');
    });
    expect(new FormData(form).get('choice')).toBe('1');
  });
});

describe('given a RadioGroup in a disabled fieldset', () => {
  afterEach(cleanup);

  it('should be disabled until the fieldset is enabled', () => {
    const { rerender } = render(
      <fieldset disabled>
        <ClassicRadioGroup />
      </fieldset>,
    );
    const group = screen.getByRole('radiogroup');
    const radios = screen.getAllByRole(RADIO_ROLE);
    expect(group).toHaveAttribute('aria-disabled', 'true');
    expect(group).toHaveAttribute('data-disabled');
    // The group must not be a tab stop when none of its items can be focused
    expect(group).toHaveAttribute('tabindex', '-1');
    radios.forEach((radio) => {
      expect(radio).toBeDisabled();
      expect(radio).toHaveAttribute('data-disabled');
    });

    rerender(
      <fieldset>
        <ClassicRadioGroup />
      </fieldset>,
    );
    expect(group).not.toHaveAttribute('aria-disabled');
    expect(group).not.toHaveAttribute('data-disabled');
    expect(group).toHaveAttribute('tabindex', '0');
    radios.forEach((radio) => {
      expect(radio).toBeEnabled();
      expect(radio).not.toHaveAttribute('data-disabled');
    });
  });

  it('should only disable the items inside of the fieldset', () => {
    render(
      <RadioGroup.Root aria-label="pets">
        <RadioGroup.Item value="1" aria-label="cat" />
        <fieldset disabled>
          <RadioGroup.Item value="2" aria-label="dog" />
        </fieldset>
      </RadioGroup.Root>,
    );
    expect(screen.getByRole('radiogroup')).not.toHaveAttribute('data-disabled');
    expect(screen.getByRole(RADIO_ROLE, { name: 'cat' })).not.toHaveAttribute('data-disabled');
    expect(screen.getByRole(RADIO_ROLE, { name: 'dog' })).toHaveAttribute('data-disabled');
  });
});
