import * as React from 'react';
import { Meter } from 'radix-ui';
import styles from './meter.stories.module.css';

export default {
  title: 'Components/Meter',
};

export const Styled = () => {
  const [value, setValue] = React.useState(24);
  return (
    <div>
      <Meter.Root className={styles.root} value={value}>
        <Meter.Label className={styles.label}>Storage Used</Meter.Label>
        <Meter.Value className={styles.value} />
        <Meter.Track className={styles.track}>
          <Meter.Indicator className={styles.indicator} />
        </Meter.Track>
      </Meter.Root>
      <hr />
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        onChange={(event) => {
          setValue(Number(event.target.value));
        }}
      />
    </div>
  );
};

export const Children = () => {
  const [value, setValue] = React.useState(24);
  return (
    <div>
      <Meter.Root className={styles.root} value={value}>
        <Meter.Label className={styles.label}>Storage Used</Meter.Label>
        <Meter.Value className={styles.value}>
          {({ formattedValue, value: currentValue }) => `${currentValue} GB (${formattedValue})`}
        </Meter.Value>
        <Meter.Track className={styles.track}>
          <Meter.Indicator className={styles.indicator} />
        </Meter.Track>
      </Meter.Root>
      <hr />
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        onChange={(event) => {
          setValue(Number(event.target.value));
        }}
      />
    </div>
  );
};

export const Render = () => {
  const [value, setValue] = React.useState(24);
  return (
    <div>
      <Meter.Root className={styles.root} value={value}>
        <Meter.Label className={styles.label}>Storage Used</Meter.Label>
        <Meter.Value
          className={styles.value}
          render={({ context, props }) => (
            <strong {...props}>
              {context.value} of 100 ({context.formattedValue})
            </strong>
          )}
        />
        <Meter.Track className={styles.track}>
          <Meter.Indicator className={styles.indicator} />
        </Meter.Track>
      </Meter.Root>
      <hr />
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        onChange={(event) => {
          setValue(Number(event.target.value));
        }}
      />
    </div>
  );
};

export const Chromatic = () => (
  <>
    <h1>Default</h1>
    <Meter.Root className={styles.root} value={24}>
      <Meter.Label className={styles.label}>Storage Used</Meter.Label>
      <Meter.Value className={styles.value} />
      <Meter.Track className={styles.track}>
        <Meter.Indicator className={styles.indicator} />
      </Meter.Track>
    </Meter.Root>

    <h1>Custom range</h1>
    <Meter.Root className={styles.root} value={0.5} min={0} max={1}>
      <Meter.Label className={styles.label}>Progress</Meter.Label>
      <Meter.Value className={styles.value} />
      <Meter.Track className={styles.track}>
        <Meter.Indicator className={styles.indicator} />
      </Meter.Track>
    </Meter.Root>

    <h1>Formatted</h1>
    <Meter.Root className={styles.root} value={30} format={{ style: 'currency', currency: 'USD' }}>
      <Meter.Label className={styles.label}>Budget</Meter.Label>
      <Meter.Value className={styles.value} />
      <Meter.Track className={styles.track}>
        <Meter.Indicator className={styles.indicator} />
      </Meter.Track>
    </Meter.Root>

    <h1>Children</h1>
    <Meter.Root className={styles.root} value={24}>
      <Meter.Label className={styles.label}>Storage Used</Meter.Label>
      <Meter.Value className={styles.value}>
        {({ formattedValue, value }) => `${value} GB (${formattedValue})`}
      </Meter.Value>
      <Meter.Track className={styles.track}>
        <Meter.Indicator className={styles.indicator} />
      </Meter.Track>
    </Meter.Root>

    <h1>Render</h1>
    <Meter.Root className={styles.root} value={24}>
      <Meter.Label className={styles.label}>Storage Used</Meter.Label>
      <Meter.Value
        className={styles.value}
        render={({ context, props }) => (
          <strong {...props}>
            {context.value} of 100 ({context.formattedValue})
          </strong>
        )}
      />
      <Meter.Track className={styles.track}>
        <Meter.Indicator className={styles.indicator} />
      </Meter.Track>
    </Meter.Root>
  </>
);
Chromatic.parameters = { chromatic: { disable: false } };
