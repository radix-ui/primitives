import * as React from 'react';
import { Form, unstable_NumberField as NumberField } from 'radix-ui';
import styles from './number-field.stories.module.css';
import formStyles from './form.stories.module.css';

export default {
  title: 'Components/NumberField',
};

export const Styled = () => (
  <NumberField.Root className={styles.root} defaultValue={100}>
    <NumberField.ScrubArea className={styles.scrubArea}>
      <label className={styles.label} htmlFor="styled">
        Amount
      </label>
      <NumberField.ScrubAreaCursor className={styles.scrubAreaCursor}>
        ↔
      </NumberField.ScrubAreaCursor>
    </NumberField.ScrubArea>
    <NumberField.Group className={styles.group}>
      <NumberField.Decrement className={styles.button}>-</NumberField.Decrement>
      <NumberField.Input id="styled" className={styles.input} />
      <NumberField.Increment className={styles.button}>+</NumberField.Increment>
    </NumberField.Group>
  </NumberField.Root>
);

export const Controlled = () => {
  const [value, setValue] = React.useState<number | null>(5);
  const [committedValue, setCommittedValue] = React.useState<number | null>(5);
  return (
    <div>
      <NumberField.Root
        className={styles.root}
        value={value}
        onValueChange={setValue}
        onValueCommit={setCommittedValue}
        min={0}
        max={20}
      >
        <label className={styles.label} htmlFor="controlled">
          Guests (0 to 20)
        </label>
        <NumberField.Group className={styles.group}>
          <NumberField.Decrement className={styles.button}>-</NumberField.Decrement>
          <NumberField.Input id="controlled" className={styles.input} />
          <NumberField.Increment className={styles.button}>+</NumberField.Increment>
        </NumberField.Group>
      </NumberField.Root>
      <p>Value: {String(value)}</p>
      <p>Committed value: {String(committedValue)}</p>
      <button type="button" onClick={() => setValue(10)}>
        Set to 10
      </button>
    </div>
  );
};

export const Formatted = () => (
  <div style={{ display: 'grid', gap: 20 }}>
    <NumberField.Root
      className={styles.root}
      defaultValue={1234.5}
      locale="en-US"
      format={{ style: 'currency', currency: 'USD' }}
    >
      <label className={styles.label} htmlFor="currency">
        Currency
      </label>
      <NumberField.Group className={styles.group}>
        <NumberField.Decrement className={styles.button}>-</NumberField.Decrement>
        <NumberField.Input id="currency" className={styles.input} />
        <NumberField.Increment className={styles.button}>+</NumberField.Increment>
      </NumberField.Group>
    </NumberField.Root>

    <NumberField.Root
      className={styles.root}
      defaultValue={0.25}
      step={0.01}
      min={0}
      max={1}
      locale="en-US"
      format={{ style: 'percent' }}
    >
      <label className={styles.label} htmlFor="percent">
        Percent
      </label>
      <NumberField.Group className={styles.group}>
        <NumberField.Decrement className={styles.button}>-</NumberField.Decrement>
        <NumberField.Input id="percent" className={styles.input} />
        <NumberField.Increment className={styles.button}>+</NumberField.Increment>
      </NumberField.Group>
    </NumberField.Root>

    <NumberField.Root className={styles.root} defaultValue={1234.5} locale="de-DE">
      <label className={styles.label} htmlFor="german">
        German
      </label>
      <NumberField.Group className={styles.group}>
        <NumberField.Decrement className={styles.button}>-</NumberField.Decrement>
        <NumberField.Input id="german" className={styles.input} />
        <NumberField.Increment className={styles.button}>+</NumberField.Increment>
      </NumberField.Group>
    </NumberField.Root>
  </div>
);

export const Steps = () => (
  <div>
    <p>Hold Alt for small steps and Shift for large steps. Scroll while focused to step.</p>
    <NumberField.Root
      className={styles.root}
      defaultValue={12}
      step={5}
      smallStep={0.5}
      largeStep={50}
      snapOnStep
      allowWheelScrub
    >
      <label className={styles.label} htmlFor="steps">
        Snaps to multiples of 5
      </label>
      <NumberField.Group className={styles.group}>
        <NumberField.Decrement className={styles.button}>-</NumberField.Decrement>
        <NumberField.Input id="steps" className={styles.input} />
        <NumberField.Increment className={styles.button}>+</NumberField.Increment>
      </NumberField.Group>
    </NumberField.Root>
  </div>
);

export const VerticalScrubArea = () => (
  <NumberField.Root className={styles.root} defaultValue={50}>
    <NumberField.ScrubArea
      className={styles.scrubArea}
      orientation="vertical"
      pixelSensitivity={4}
      teleportDistance={200}
    >
      <label className={styles.label} htmlFor="vertical">
        Drag up or down
      </label>
      <NumberField.ScrubAreaCursor className={styles.scrubAreaCursor}>
        ↕
      </NumberField.ScrubAreaCursor>
    </NumberField.ScrubArea>
    <NumberField.Group className={styles.group}>
      <NumberField.Decrement className={styles.button}>-</NumberField.Decrement>
      <NumberField.Input id="vertical" className={styles.input} />
      <NumberField.Increment className={styles.button}>+</NumberField.Increment>
    </NumberField.Group>
  </NumberField.Root>
);

export const WithinForm = () => {
  const [changeCount, setChangeCount] = React.useState(0);
  const [data, setData] = React.useState<Record<string, FormDataEntryValue>>({});
  const [submittedData, setSubmittedData] = React.useState<Record<string, FormDataEntryValue>>();
  return (
    <form
      onChange={(event) => {
        setChangeCount((prevChangeCount) => prevChangeCount + 1);
        setData(Object.fromEntries(new FormData(event.currentTarget)));
      }}
      onSubmit={(event) => {
        event.preventDefault();
        setSubmittedData(Object.fromEntries(new FormData(event.currentTarget)));
      }}
    >
      <NumberField.Root name="price" className={styles.root} required min={0} step={5}>
        <label className={styles.label} htmlFor="price">
          Price (required, multiple of 5)
        </label>
        <NumberField.Group className={styles.group}>
          <NumberField.Decrement className={styles.button}>-</NumberField.Decrement>
          <NumberField.Input id="price" className={styles.input} />
          <NumberField.Increment className={styles.button}>+</NumberField.Increment>
        </NumberField.Group>
        <NumberField.HiddenInput />
      </NumberField.Root>
      <br />

      <NumberField.Root name="quantity" className={styles.root} defaultValue={1}>
        <label className={styles.label} htmlFor="quantity">
          Quantity
        </label>
        <NumberField.Group className={styles.group}>
          <NumberField.Decrement className={styles.button}>-</NumberField.Decrement>
          <NumberField.Input id="quantity" className={styles.input} />
          <NumberField.Increment className={styles.button}>+</NumberField.Increment>
        </NumberField.Group>
        <NumberField.HiddenInput />
      </NumberField.Root>
      <br />

      <button type="submit">Submit</button>
      <button type="reset">Reset</button>
      <p>
        Changes: {changeCount} {JSON.stringify(data)}
      </p>
      <p>Submitted: {JSON.stringify(submittedData)}</p>
    </form>
  );
};

export const WithFormControl = () => {
  const [submittedData, setSubmittedData] = React.useState<Record<string, FormDataEntryValue>>();
  return (
    <Form.Root
      className={formStyles.form}
      onSubmit={(event) => {
        event.preventDefault();
        setSubmittedData(Object.fromEntries(new FormData(event.currentTarget)));
      }}
      onReset={() => setSubmittedData(undefined)}
    >
      <Form.Field name="amount">
        <Form.Label className={styles.label} htmlFor="amount">
          Amount (required, at least 1,000, multiple of 50)
        </Form.Label>
        <NumberField.Root
          className={styles.root}
          locale="en-US"
          required
          min={1000}
          step={50}
          allowOutOfRange
        >
          <NumberField.Group className={styles.group}>
            <NumberField.Decrement className={styles.button}>-</NumberField.Decrement>
            <NumberField.Input
              id="amount"
              className={styles.input}
              aria-describedby="amount-missing amount-range amount-step amount-taken"
            />
            <NumberField.Increment className={styles.button}>+</NumberField.Increment>
          </NumberField.Group>
          <Form.Control asChild>
            <NumberField.HiddenInput />
          </Form.Control>
        </NumberField.Root>
        <Form.Message id="amount-missing" match="valueMissing">
          Enter an amount
        </Form.Message>
        <Form.Message id="amount-range" match="rangeUnderflow">
          Enter at least 1,000
        </Form.Message>
        <Form.Message id="amount-step" match="stepMismatch">
          Enter a multiple of 50
        </Form.Message>
        <Form.Message id="amount-taken" match={(value) => value === '2000'}>
          2,000 is already taken
        </Form.Message>
      </Form.Field>
      <br />

      <Form.Submit>Submit</Form.Submit>
      <button type="reset">Reset</button>
      <p>Submitted: {JSON.stringify(submittedData)}</p>
    </Form.Root>
  );
};

export const Chromatic = () => (
  <>
    <h1>Default</h1>
    <NumberField.Root className={styles.root} defaultValue={100} locale="en-US">
      <NumberField.ScrubArea className={styles.scrubArea}>Amount</NumberField.ScrubArea>
      <NumberField.Group className={styles.group}>
        <NumberField.Decrement className={styles.button}>-</NumberField.Decrement>
        <NumberField.Input className={styles.input} aria-label="Amount" />
        <NumberField.Increment className={styles.button}>+</NumberField.Increment>
      </NumberField.Group>
    </NumberField.Root>

    <h1>Empty</h1>
    <NumberField.Root className={styles.root} locale="en-US">
      <NumberField.Group className={styles.group}>
        <NumberField.Decrement className={styles.button}>-</NumberField.Decrement>
        <NumberField.Input className={styles.input} aria-label="Amount" placeholder="Amount" />
        <NumberField.Increment className={styles.button}>+</NumberField.Increment>
      </NumberField.Group>
    </NumberField.Root>

    <h1>Formatted</h1>
    <NumberField.Root
      className={styles.root}
      defaultValue={1234.5}
      locale="en-US"
      format={{ style: 'currency', currency: 'USD' }}
    >
      <NumberField.Group className={styles.group}>
        <NumberField.Decrement className={styles.button}>-</NumberField.Decrement>
        <NumberField.Input className={styles.input} aria-label="Amount" />
        <NumberField.Increment className={styles.button}>+</NumberField.Increment>
      </NumberField.Group>
    </NumberField.Root>

    <h1>At the maximum</h1>
    <NumberField.Root className={styles.root} defaultValue={10} max={10} locale="en-US">
      <NumberField.Group className={styles.group}>
        <NumberField.Decrement className={styles.button}>-</NumberField.Decrement>
        <NumberField.Input className={styles.input} aria-label="Amount" />
        <NumberField.Increment className={styles.button}>+</NumberField.Increment>
      </NumberField.Group>
    </NumberField.Root>

    <h1>Disabled</h1>
    <NumberField.Root className={styles.root} defaultValue={100} locale="en-US" disabled>
      <NumberField.Group className={styles.group}>
        <NumberField.Decrement className={styles.button}>-</NumberField.Decrement>
        <NumberField.Input className={styles.input} aria-label="Amount" />
        <NumberField.Increment className={styles.button}>+</NumberField.Increment>
      </NumberField.Group>
    </NumberField.Root>

    <h1>Read-only</h1>
    <NumberField.Root className={styles.root} defaultValue={100} locale="en-US" readOnly>
      <NumberField.Group className={styles.group}>
        <NumberField.Decrement className={styles.button}>-</NumberField.Decrement>
        <NumberField.Input className={styles.input} aria-label="Amount" />
        <NumberField.Increment className={styles.button}>+</NumberField.Increment>
      </NumberField.Group>
    </NumberField.Root>
  </>
);
Chromatic.parameters = { chromatic: { disable: false } };
