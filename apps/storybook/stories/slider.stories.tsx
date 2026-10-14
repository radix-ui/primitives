/* eslint-disable react/jsx-pascal-case */
import * as React from 'react';
import { Direction, Slider, Slot } from 'radix-ui';
import serialize from 'form-serialize';
import styles from './slider.stories.module.css';
import { customMergeProps } from './custom-merge-props';

export default { title: 'Components/Slider' };

export const Styled = () => (
  <Slider.Root className={styles.root} data-testid="slider">
    <Slider.Track className={styles.track}>
      <Slider.Range className={styles.range} />
    </Slider.Track>
    <Slider.Thumb className={styles.thumb} />
  </Slider.Root>
);

export const WithOnValueCommit = () => (
  <>
    <Slider.Root className={styles.root} defaultValue={[20]} onValueCommit={console.log}>
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>
    <p>Check the console for the `onValueCommit` log</p>
  </>
);

export const RightToLeft = () => (
  <Slider.Root className={styles.root} dir="rtl">
    <Slider.Track className={styles.track}>
      <Slider.Range className={styles.range} />
    </Slider.Track>
    <Slider.Thumb className={styles.thumb} />
  </Slider.Root>
);

export const Horizontal = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 50 }}>
    <Slider.Root
      className={styles.root}
      defaultValue={[10, 30]}
      minStepsBetweenThumbs={1}
      onValueChange={(value) => console.log(value)}
    >
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>

    <Slider.Root className={styles.root} defaultValue={[10]}>
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>
  </div>
);

export const Vertical = () => (
  <div style={{ display: 'flex', gap: 50 }}>
    <Slider.Root className={styles.root} defaultValue={[10, 30]} orientation="vertical">
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>

    <Slider.Root className={styles.root} defaultValue={[10]} orientation="vertical">
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>
  </div>
);

export const Inversions = () => (
  <>
    <h1>Inversions</h1>
    <h2>Horizontal</h2>
    <div style={{ display: 'flex', gap: 50 }}>
      <div style={{ flex: 1 }}>
        <h3>LTR</h3>
        <h4>default</h4>
        <Slider.Root className={styles.root} defaultValue={[20]}>
          <Slider.Track className={styles.track}>
            <Slider.Range className={styles.range} />
          </Slider.Track>
          <Slider.Thumb className={styles.thumb} />
        </Slider.Root>

        <h4>Inverted</h4>
        <Slider.Root className={styles.root} defaultValue={[20]} inverted>
          <Slider.Track className={styles.track}>
            <Slider.Range className={styles.range} />
          </Slider.Track>
          <Slider.Thumb className={styles.thumb} />
        </Slider.Root>
      </div>

      <div style={{ flex: 1 }}>
        <h3>RTL</h3>
        <h4>Default</h4>
        <Slider.Root className={styles.root} defaultValue={[20]} dir="rtl">
          <Slider.Track className={styles.track}>
            <Slider.Range className={styles.range} />
          </Slider.Track>
          <Slider.Thumb className={styles.thumb} />
        </Slider.Root>

        <h4>Inverted</h4>
        <Slider.Root className={styles.root} defaultValue={[20]} dir="rtl" inverted>
          <Slider.Track className={styles.track}>
            <Slider.Range className={styles.range} />
          </Slider.Track>
          <Slider.Thumb className={styles.thumb} />
        </Slider.Root>
      </div>
    </div>

    <h2>Vertical</h2>
    <div style={{ display: 'flex', gap: 50 }}>
      <div style={{ flex: 1 }}>
        <h3>LTR</h3>
        <div style={{ display: 'flex', gap: 50 }}>
          <div>
            <h4>Default</h4>
            <Slider.Root className={styles.root} defaultValue={[20]} orientation="vertical">
              <Slider.Track className={styles.track}>
                <Slider.Range className={styles.range} />
              </Slider.Track>
              <Slider.Thumb className={styles.thumb} />
            </Slider.Root>
          </div>

          <div>
            <h4>Inverted</h4>
            <Slider.Root
              className={styles.root}
              defaultValue={[20]}
              orientation="vertical"
              inverted
            >
              <Slider.Track className={styles.track}>
                <Slider.Range className={styles.range} />
              </Slider.Track>
              <Slider.Thumb className={styles.thumb} />
            </Slider.Root>
          </div>
        </div>
      </div>

      <div style={{ flex: 1 }}>
        <h3>RTL</h3>
        <div style={{ display: 'flex', gap: 50 }}>
          <div>
            <h4>Default</h4>
            <Slider.Root
              className={styles.root}
              defaultValue={[20]}
              dir="rtl"
              orientation="vertical"
            >
              <Slider.Track className={styles.track}>
                <Slider.Range className={styles.range} />
              </Slider.Track>
              <Slider.Thumb className={styles.thumb} />
            </Slider.Root>
          </div>

          <div>
            <h4>Inverted</h4>
            <Slider.Root
              className={styles.root}
              defaultValue={[20]}
              dir="rtl"
              orientation="vertical"
              inverted
            >
              <Slider.Track className={styles.track}>
                <Slider.Range className={styles.range} />
              </Slider.Track>
              <Slider.Thumb className={styles.thumb} />
            </Slider.Root>
          </div>
        </div>
      </div>
    </div>
  </>
);

export const WithMinimumStepsBetweenThumbs = () => (
  <Slider.Root className={styles.root} defaultValue={[10, 30]} minStepsBetweenThumbs={3}>
    <Slider.Track className={styles.track}>
      <Slider.Range className={styles.range} />
    </Slider.Track>
    <Slider.Thumb className={styles.thumb} />
    <Slider.Thumb className={styles.thumb} />
  </Slider.Root>
);

export const WithPreserveThumbOrder = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 50 }}>
    <p>Tab to either thumb, then press Home or End to move the focused thumb.</p>
    <div>
      <h4>Default (thumbs can swap)</h4>
      <Slider.Root className={styles.root} defaultValue={[10, 30]}>
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
    </div>

    <div>
      <h4>preserveThumbOrder</h4>
      <Slider.Root className={styles.root} defaultValue={[10, 30]} preserveThumbOrder>
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
    </div>

    <div>
      <h4>preserveThumbOrder with minStepsBetweenThumbs</h4>
      <Slider.Root
        className={styles.root}
        defaultValue={[10, 30, 60, 80]}
        minStepsBetweenThumbs={10}
        preserveThumbOrder
      >
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
        <Slider.Thumb className={styles.thumb} />
        <Slider.Thumb className={styles.thumb} />
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
    </div>
  </div>
);

export const WithOrigin = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 50 }}>
    <div>
      <h4>origin={'{0}'}, from -100 to 100</h4>
      <Slider.Root className={styles.root} min={-100} max={100} defaultValue={[-40]}>
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} origin={0} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
    </div>

    <div>
      <h4>origin={'{0}'}, from -5 to 35</h4>
      <Slider.Root className={styles.root} min={-5} max={35} defaultValue={[20]}>
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} origin={0} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
    </div>

    <div>
      <h4>origin={'{0}'}, right-to-left</h4>
      <Slider.Root className={styles.root} min={-100} max={100} defaultValue={[40]} dir="rtl">
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} origin={0} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
    </div>
  </div>
);

export const WithMultipleRanges = () => {
  const [minStepsBetweenThumbs, setMinStepsBetweenThumbs] = React.useState(0);

  return (
    <>
      <label>
        Minimum steps between thumbs:{' '}
        <input
          type="number"
          value={minStepsBetweenThumbs}
          onChange={(event) => setMinStepsBetweenThumbs(Number(event.target.value))}
          style={{ width: 30 }}
        />
      </label>

      <br />
      <br />

      <Slider.Root
        className={styles.root}
        defaultValue={[10, 15, 20, 80]}
        minStepsBetweenThumbs={minStepsBetweenThumbs}
      >
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
        <Slider.Thumb className={styles.thumb} />
        <Slider.Thumb className={styles.thumb} />
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
    </>
  );
};

export const OffGridValue = () => {
  const [value, setValue] = React.useState([32.2]);
  return (
    <>
      <Slider.Root className={styles.root} value={value} onValueChange={setValue} step={1}>
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
      <div>{value}</div>
    </>
  );
};

export const SmallSteps = () => {
  const [value, setValue] = React.useState([0.1005]);
  return (
    <>
      <Slider.Root
        className={styles.root}
        value={value}
        onValueChange={setValue}
        min={0.1005}
        max={0.2025}
        step={0.003}
      >
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
      <div>{value}</div>
    </>
  );
};

export const WithinForm = () => {
  const [data, setData] = React.useState({
    single: [0],
    multiple: [10, 15, 20, 80],
    price: {
      min: 30,
      max: 70,
    },
  });
  const [fieldData, setFieldData] = React.useState({ controlled: 50, native: 50 });

  const setFieldValue = (name: keyof typeof fieldData, value: number) => {
    // Values above 80 are rejected so the controlled value stays put.
    if (value <= 80) {
      setFieldData((prevData) => ({ ...prevData, [name]: value }));
    }
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        console.log(serialize(event.currentTarget, { hash: true }));
      }}
      onChange={(event) => {
        const formData = serialize(event.currentTarget, { hash: true });
        setData(formData as any);
      }}
    >
      <fieldset>
        <legend>Single value: {String(data.single)}</legend>
        <Slider.Root name="single" defaultValue={data.single} className={styles.root}>
          <Slider.Track className={styles.track}>
            <Slider.Range className={styles.range} />
          </Slider.Track>
          <Slider.Thumb className={styles.thumb} />
        </Slider.Root>
      </fieldset>

      <br />
      <br />

      <fieldset>
        <legend>Multiple value: {String(data.multiple)}</legend>
        <Slider.Root name="multiple" defaultValue={data.multiple} className={styles.root}>
          <Slider.Track className={styles.track}>
            <Slider.Range className={styles.range} />
          </Slider.Track>
          <Slider.Thumb className={styles.thumb} />
          <Slider.Thumb className={styles.thumb} />
          <Slider.Thumb className={styles.thumb} />
          <Slider.Thumb className={styles.thumb} />
        </Slider.Root>
      </fieldset>

      <br />
      <br />

      <fieldset>
        <legend>Multiple values (with named thumbs): {JSON.stringify(data.price)}</legend>
        <Slider.Root defaultValue={[data.price.min, data.price.max]} className={styles.root}>
          <Slider.Track className={styles.track}>
            <Slider.Range className={styles.range} />
          </Slider.Track>
          <Slider.Thumb className={styles.thumb} name="price[min]" />
          <Slider.Thumb className={styles.thumb} name="price[max]" />
        </Slider.Root>
      </fieldset>

      <br />
      <br />

      <fieldset>
        <legend>Controlled value (values above 80 are rejected)</legend>
        <Slider.Root
          name="controlled"
          value={[fieldData.controlled]}
          onValueChange={([value]) => setFieldValue('controlled', value!)}
          className={styles.root}
        >
          <Slider.Track className={styles.track}>
            <Slider.Range className={styles.range} />
          </Slider.Track>
          <Slider.Thumb className={styles.thumb} />
        </Slider.Root>
      </fieldset>

      <br />
      <br />

      <fieldset>
        <legend>Native input (values above 80 are rejected)</legend>
        <input
          type="range"
          name="native"
          min={0}
          max={100}
          value={fieldData.native}
          onChange={(event) => setFieldValue('native', Number(event.target.value))}
        />
      </fieldset>

      <br />
      <br />

      <button type="submit">Submit</button>
      <hr />
      <div>
        <h2>Form data:</h2>
        <pre>{JSON.stringify(data, null, 2)}</pre>
      </div>
      <div>
        <h2>Field data:</h2>
        <pre>{JSON.stringify(fieldData, null, 2)}</pre>
      </div>
    </form>
  );
};

export const WithinFormReset = () => {
  const [controlled, setControlled] = React.useState([40]);

  return (
    <form onSubmit={(event) => event.preventDefault()}>
      <p>
        Move the thumbs, then press <strong>Reset</strong>. Each slider returns to its initial value
        (the uncontrolled slider via its <code>defaultValue</code>, the controlled slider via its
        initial <code>value</code> state).
      </p>

      <fieldset>
        <legend>Uncontrolled (defaultValue)</legend>
        <Slider.Root name="uncontrolled" defaultValue={[20]} className={styles.root}>
          <Slider.Track className={styles.track}>
            <Slider.Range className={styles.range} />
          </Slider.Track>
          <Slider.Thumb className={styles.thumb} />
        </Slider.Root>
      </fieldset>

      <br />
      <br />

      <fieldset>
        <legend>Controlled value: {String(controlled)}</legend>
        <Slider.Root
          name="controlled"
          value={controlled}
          onValueChange={setControlled}
          className={styles.root}
        >
          <Slider.Track className={styles.track}>
            <Slider.Range className={styles.range} />
          </Slider.Track>
          <Slider.Thumb className={styles.thumb} />
        </Slider.Root>
      </fieldset>

      <br />
      <br />

      <button type="reset">Reset</button>
    </form>
  );
};

export const BubbleInputWithinForm = () => {
  const [data, setData] = React.useState<any>({ single: [25], price: { min: 30, max: 70 } });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        console.log(serialize(event.currentTarget, { hash: true }));
      }}
      onChange={(event) => {
        setData(serialize(event.currentTarget, { hash: true }));
      }}
    >
      <p>
        Each thumb renders a hidden native control — the `Slider.unstable_BubbleInput` part — that
        is submitted within the form.
      </p>

      <fieldset>
        <legend>Single value: {String(data.single)}</legend>
        <Slider.Root name="single" defaultValue={data.single} className={styles.root}>
          <Slider.Track className={styles.track}>
            <Slider.Range className={styles.range} />
          </Slider.Track>
          <Slider.Thumb className={styles.thumb} />
        </Slider.Root>
      </fieldset>

      <br />
      <br />

      <fieldset>
        <legend>Named thumbs: {JSON.stringify(data.price)}</legend>
        <Slider.Root defaultValue={[data.price.min, data.price.max]} className={styles.root}>
          <Slider.Track className={styles.track}>
            <Slider.Range className={styles.range} />
          </Slider.Track>
          <Slider.Thumb className={styles.thumb} name="price[min]" />
          <Slider.Thumb className={styles.thumb} name="price[max]" />
        </Slider.Root>
      </fieldset>

      <br />
      <button type="submit">Submit</button>
    </form>
  );
};

export const Parts = () => {
  const [data, setData] = React.useState<any>({ price: { min: 30, max: 70 } });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        console.log(serialize(event.currentTarget, { hash: true }));
      }}
      onChange={(event) => {
        setData(serialize(event.currentTarget, { hash: true }));
      }}
    >
      <p>
        Each thumb is composed from its individual parts. `Slider.unstable_ThumbProvider` exposes
        the per-thumb context, `Slider.unstable_ThumbTrigger` renders the draggable thumb, and
        `Slider.unstable_BubbleInput` renders the hidden native control. This lets you decouple the
        bubble input from the thumb (e.g. render it elsewhere or customize it) instead of relying on
        `Slider.Thumb` to render it implicitly.
      </p>

      <fieldset>
        <legend>Named thumbs: {JSON.stringify(data.price)}</legend>
        <Slider.Root defaultValue={[data.price.min, data.price.max]} className={styles.root}>
          <Slider.Track className={styles.track}>
            <Slider.Range className={styles.range} />
          </Slider.Track>

          <Slider.unstable_ThumbProvider name="price[min]">
            <Slider.unstable_ThumbTrigger className={styles.thumb} />
            <Slider.unstable_BubbleInput />
          </Slider.unstable_ThumbProvider>

          <Slider.unstable_ThumbProvider name="price[max]">
            <Slider.unstable_ThumbTrigger className={styles.thumb} />
            <Slider.unstable_BubbleInput />
          </Slider.unstable_ThumbProvider>
        </Slider.Root>
      </fieldset>

      <br />
      <button type="submit">Submit</button>
    </form>
  );
};

export const Strict = () => (
  <React.StrictMode>
    <Slider.Root className={styles.root}>
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>
    <Slider.Root className={styles.root} defaultValue={[10, 15, 20, 80]}>
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
      <Slider.Thumb className={styles.thumb} />
      <Slider.Thumb className={styles.thumb} />
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>
  </React.StrictMode>
);

export const InScrollableContext = () => {
  const [value, setValue] = React.useState(0);

  return (
    <div style={{ width: '40vw', overflowX: 'scroll', border: '1px' }}>
      <Slider.Root
        className={styles.root}
        style={{ width: '100vw' }}
        value={[value]}
        onValueChange={([newValue]) => setValue(newValue!)}
      >
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
    </div>
  );
};

export const WithCustomMergeProps = () => (
  <Slot.Provider unstableMergeProps={customMergeProps}>
    <Slider.Root className={styles.root} defaultValue={[40]}>
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} asChild>
        <span data-custom-merge />
      </Slider.Thumb>
    </Slider.Root>
  </Slot.Provider>
);

export const Chromatic = () => (
  <>
    <h1>Uncontrolled</h1>
    <h2>LTR</h2>
    <Slider.Root className={styles.root} defaultValue={[20]}>
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>
    <Slider.Root className={styles.root} defaultValue={[10, 30]}>
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>

    <h2>RTL</h2>
    <Slider.Root className={styles.root} defaultValue={[20]} dir="rtl">
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>
    <Slider.Root className={styles.root} defaultValue={[10, 30]} dir="rtl">
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>

    <h2>Multiple ranges</h2>
    <Slider.Root className={styles.root} defaultValue={[10, 15, 20, 80]}>
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
      <Slider.Thumb className={styles.thumb} />
      <Slider.Thumb className={styles.thumb} />
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>

    <h1>Controlled</h1>
    <h2>LTR</h2>
    <Slider.Root className={styles.root} value={[20]}>
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>
    <Slider.Root className={styles.root} value={[10, 30]}>
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>

    <h1>Direction</h1>
    <h2>Prop</h2>
    <Slider.Root className={styles.root} value={[20]} dir="rtl">
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>
    <Slider.Root className={styles.root} value={[10, 30]} dir="rtl">
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>

    <h2>Inherited</h2>
    <Direction.Provider dir="rtl">
      <Slider.Root className={styles.root} value={[20]}>
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
      <Slider.Root className={styles.root} value={[10, 30]}>
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
    </Direction.Provider>

    <h1>Scenarios</h1>
    <h2>Extremes</h2>
    <Slider.Root className={styles.root} defaultValue={[0, 100]}>
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>

    <h2>0 case</h2>
    <Slider.Root className={styles.root} defaultValue={[0]} min={-100} max={100}>
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>

    <h2>Multiple ranges</h2>
    <Slider.Root className={styles.root} value={[10, 15, 20, 80]}>
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
      <Slider.Thumb className={styles.thumb} />
      <Slider.Thumb className={styles.thumb} />
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>

    <h2>Vertical</h2>
    <div style={{ display: 'flex' }}>
      <Slider.Root className={styles.root} defaultValue={[10, 30]} orientation="vertical">
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
      <Slider.Root className={styles.root} defaultValue={[20]} orientation="vertical">
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
    </div>

    <h2>Out of bound value (negative)</h2>
    <Slider.Root className={styles.root} defaultValue={[-9000]} min={0} max={100}>
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>

    <h2>Out of bound value (positive)</h2>
    <Slider.Root className={styles.root} defaultValue={[9000]} min={0} max={100}>
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>

    <h1>Disabled</h1>
    <Slider.Root className={styles.root} defaultValue={[20]} disabled>
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumb} />
    </Slider.Root>

    <Inversions />

    <h1>State attributes</h1>
    <h2>Default</h2>
    <Slider.Root className={styles.rootAttr} defaultValue={[20]}>
      <Slider.Track className={styles.trackAttr}>
        <Slider.Range className={styles.rangeAttr} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumbAttr} />
    </Slider.Root>

    <h2>Disabled</h2>
    <Slider.Root className={styles.rootAttr} defaultValue={[20]} disabled>
      <Slider.Track className={styles.trackAttr}>
        <Slider.Range className={styles.rangeAttr} />
      </Slider.Track>
      <Slider.Thumb className={styles.thumbAttr} />
    </Slider.Root>
  </>
);
Chromatic.parameters = { chromatic: { disable: false } };

export const ThumbAlignment = () => (
  <React.StrictMode>
    <h1>Thumb Alignment</h1>
    <h2>
      <code>"edge-proportional"</code> (default)
    </h2>
    <div style={{ padding: 20 }}>
      <Slider.Root className={styles.root} thumbAlignment="edge-proportional">
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
    </div>

    <h2>
      <code>"edge"</code>
    </h2>
    <div style={{ padding: 20 }}>
      <Slider.Root className={styles.root} thumbAlignment="edge">
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
    </div>

    <h2>
      <code>"center"</code>
    </h2>
    <div style={{ padding: 20 }}>
      <Slider.Root className={styles.root} thumbAlignment="center">
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
    </div>

    <h2>Differently sized thumbs</h2>
    <h3>Contained within slider (default)</h3>
    <div style={{ padding: 20 }}>
      <Slider.Root className={styles.root} defaultValue={[20, 80]}>
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
        <Slider.Thumb className={styles.thumb} style={{ width: 50, height: 50 }} />
      </Slider.Root>
    </div>

    <h3>Contained within slider, staying under the pointer</h3>
    <div style={{ padding: 20 }}>
      <Slider.Root className={styles.root} defaultValue={[20, 80]} thumbAlignment="edge">
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
        <Slider.Thumb className={styles.thumb} style={{ width: 50, height: 50 }} />
      </Slider.Root>
    </div>

    <h3>Extending beyond slider edges</h3>
    <div style={{ padding: 20 }}>
      <Slider.Root className={styles.root} defaultValue={[20, 80]} thumbAlignment="center">
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
        <Slider.Thumb className={styles.thumb} style={{ width: 50, height: 50 }} />
      </Slider.Root>
    </div>

    <h3>
      With <code>preserveThumbOrder</code>
    </h3>
    <div style={{ padding: 20 }}>
      <Slider.Root className={styles.root} defaultValue={[20, 80]} preserveThumbOrder>
        <Slider.Track className={styles.track}>
          <Slider.Range className={styles.range} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
        <Slider.Thumb className={styles.thumb} style={{ width: 50, height: 50 }} />
      </Slider.Root>
    </div>

    <h2>Vertical</h2>
    <div style={{ display: 'flex', gap: 50 }}>
      <div style={{ flex: 1 }}>
        <h3>Contained within slider (default)</h3>
        <Slider.Root className={styles.root} orientation="vertical">
          <Slider.Track className={styles.track}>
            <Slider.Range className={styles.range} />
          </Slider.Track>
          <Slider.Thumb className={styles.thumb} />
        </Slider.Root>
      </div>

      <div style={{ flex: 1 }}>
        <h3>Contained within slider, staying under the pointer</h3>
        <Slider.Root className={styles.root} orientation="vertical" thumbAlignment="edge">
          <Slider.Track className={styles.track}>
            <Slider.Range className={styles.range} />
          </Slider.Track>
          <Slider.Thumb className={styles.thumb} />
        </Slider.Root>
      </div>

      <div style={{ flex: 1 }}>
        <h3>Extending beyond slider edges</h3>
        <Slider.Root className={styles.root} orientation="vertical" thumbAlignment="center">
          <Slider.Track className={styles.track}>
            <Slider.Range className={styles.range} />
          </Slider.Track>
          <Slider.Thumb className={styles.thumb} />
        </Slider.Root>
      </div>
    </div>
  </React.StrictMode>
);

export const EdgeThumbAlignmentRange = () => (
  <React.StrictMode>
    <h1>
      Range with <code>"edge"</code> thumb alignment
    </h1>
    <p>
      The range ends at the centers of the thumbs, which can be drawn past each other or the{' '}
      <code>origin</code>.
    </p>

    <h2>Single thumb</h2>
    <div data-testid="single-thumb" style={{ width: 300, paddingBlock: 20 }}>
      <Slider.Root className={styles.root} defaultValue={[25]} thumbAlignment="edge">
        <Slider.Track className={styles.track} data-testid="track">
          <Slider.Range className={styles.range} data-testid="range" />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
    </div>

    <h2>Differently sized thumbs</h2>
    <div data-testid="different-sizes" style={{ width: 300, paddingBlock: 20 }}>
      <Slider.Root className={styles.root} defaultValue={[20, 80]} thumbAlignment="edge">
        <Slider.Track className={styles.track} data-testid="track">
          <Slider.Range className={styles.range} data-testid="range" />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
        <Slider.Thumb className={styles.thumb} style={{ width: 50, height: 50 }} />
      </Slider.Root>
    </div>

    <h2>Differently sized thumbs drawn past each other</h2>
    <div data-testid="crossed-thumbs" style={{ width: 300, paddingBlock: 20 }}>
      <Slider.Root className={styles.root} defaultValue={[10, 12]} thumbAlignment="edge">
        <Slider.Track className={styles.track} data-testid="track">
          <Slider.Range className={styles.range} data-testid="range" />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} style={{ width: 75, height: 75, opacity: 0.5 }} />
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
    </div>

    <h2>
      Thumb near <code>origin</code> at the start
    </h2>
    <div data-testid="origin-near-start" style={{ width: 300, paddingBlock: 20 }}>
      <Slider.Root className={styles.root} defaultValue={[21]} thumbAlignment="edge">
        <Slider.Track className={styles.track} data-testid="track">
          <Slider.Range className={styles.range} data-testid="range" origin={21} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
    </div>

    <h2>
      Thumb near <code>origin</code> at the end
    </h2>
    <div data-testid="origin-near-end" style={{ width: 300, paddingBlock: 20 }}>
      <Slider.Root className={styles.root} defaultValue={[80]} thumbAlignment="edge">
        <Slider.Track className={styles.track} data-testid="track">
          <Slider.Range className={styles.range} data-testid="range" origin={80} />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
    </div>

    <h2>Right-to-left</h2>
    <div data-testid="right-to-left" style={{ width: 300, paddingBlock: 20 }}>
      <Slider.Root className={styles.root} defaultValue={[25]} dir="rtl" thumbAlignment="edge">
        <Slider.Track className={styles.track} data-testid="track">
          <Slider.Range className={styles.range} data-testid="range" />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
    </div>

    <h2>Vertical</h2>
    <div data-testid="vertical" style={{ paddingInline: 20 }}>
      <Slider.Root
        className={styles.root}
        defaultValue={[25]}
        orientation="vertical"
        thumbAlignment="edge"
      >
        <Slider.Track className={styles.track} data-testid="track">
          <Slider.Range className={styles.range} data-testid="range" />
        </Slider.Track>
        <Slider.Thumb className={styles.thumb} />
      </Slider.Root>
    </div>
  </React.StrictMode>
);
