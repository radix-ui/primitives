import * as React from 'react';
import {
  Checkbox,
  Form,
  Label,
  RadioGroup,
  Select,
  Slider,
  Switch,
  unstable_NumberField as NumberField,
  unstable_OneTimePasswordField as OneTimePasswordField,
  unstable_PasswordToggleField as PasswordToggleField,
} from 'radix-ui';
import styles from './form.stories.module.css';
import checkboxStyles from './checkbox.stories.module.css';
import radioGroupStyles from './radio-group.stories.module.css';
import selectStyles from './select.stories.module.css';
import sliderStyles from './slider.stories.module.css';
import switchStyles from './switch.stories.module.css';

export default { title: 'Components/Form' };

export const Basic = () => {
  const [loading, setLoading] = React.useState(false);
  const [serverErrors, setServerErrors] = React.useState<{ email?: boolean; password?: boolean }>(
    {},
  );

  return (
    <>
      <Form.Root
        className={styles.form}
        onClearServerErrors={() => setServerErrors({})}
        onSubmit={async (event) => {
          const form = event.currentTarget;
          event.preventDefault();

          const formData = new FormData(form);

          setLoading(true);
          await wait(500);
          setLoading(false);

          const errors = new Set();
          if (!(formData.get('email') as string).includes('@gmail.com')) errors.add('email');
          if (!(formData.get('password') as string).includes('#')) errors.add('password');

          if (errors.size > 0) {
            setServerErrors(Object.fromEntries([...errors].map((name) => [name, true])));
            return;
          }

          window.alert(JSON.stringify(Object.fromEntries(formData), null, 2));
        }}
      >
        <Form.Field name="email" serverInvalid={serverErrors.email}>
          <Form.Label>Email</Form.Label>
          <Form.Control
            type="email"
            required
            onChange={() => setServerErrors((prev) => ({ ...prev, email: false }))}
          />
          <Form.Message match="valueMissing" />
          <Form.Message match="typeMismatch" forceMatch={serverErrors.email}>
            Email is invalid
          </Form.Message>
        </Form.Field>

        <Form.Field name="password" serverInvalid={serverErrors.password}>
          <Form.Label>Password</Form.Label>
          <Form.Control
            type="password"
            required
            onChange={() => setServerErrors((prev) => ({ ...prev, password: false }))}
          />
          <Form.Message match="valueMissing">Password is required</Form.Message>
          <Form.Message
            match={(value) => value.match(/.*[0-9]+.*/) === null}
            forceMatch={serverErrors.password}
          >
            Password is not complex enough
          </Form.Message>
          {serverErrors.password && <Form.Message>Woops</Form.Message>}
        </Form.Field>

        <Form.Submit disabled={loading}>Submit</Form.Submit>
        <button type="reset">Reset</button>
      </Form.Root>
    </>
  );
};

export const AsyncValidationLifecycle = () => {
  const formRef = React.useRef<HTMLFormElement>(null);
  const pendingValidation = React.useRef<Promise<boolean> | null>(null);
  const resolveValidation = React.useRef<((matches: boolean) => void) | null>(null);
  const [showControl, setShowControl] = React.useState(true);
  const [pending, setPending] = React.useState(false);
  const [nativeChanges, setNativeChanges] = React.useState(0);
  const [matcherCalls, setMatcherCalls] = React.useState(0);

  React.useEffect(() => {
    const form = formRef.current;
    const handleChange = () => setNativeChanges((count) => count + 1);
    form?.addEventListener('change', handleChange);
    return () => form?.removeEventListener('change', handleChange);
  }, []);

  const match = React.useCallback(() => {
    setMatcherCalls((count) => count + 1);
    if (!pendingValidation.current) {
      pendingValidation.current = new Promise<boolean>((resolve) => {
        resolveValidation.current = resolve;
      });
      setPending(true);
    }
    return pendingValidation.current;
  }, []);

  return (
    <>
      <p>
        Enter alice and tab away to start validation. Edit to bob and back to alice without
        blurring, then resolve: no error should return. Alternatively, remove the control before
        resolving: its message should stay hidden. Resolve without either action to check that a
        current validation still shows its error.
      </p>
      <Form.Root ref={formRef} className={styles.form} onSubmit={(event) => event.preventDefault()}>
        <Form.Field name="name">
          {showControl && (
            <>
              <Form.Label>Name</Form.Label>
              <Form.Control />
            </>
          )}
          <Form.Message match={match}>Invalid name</Form.Message>
        </Form.Field>
        <button type="button" onClick={() => setShowControl((shown) => !shown)}>
          {showControl ? 'Remove control' : 'Restore control'}
        </button>
        <button
          type="button"
          disabled={!pending}
          onClick={() => {
            resolveValidation.current?.(true);
            pendingValidation.current = null;
            resolveValidation.current = null;
            setPending(false);
          }}
        >
          Resolve validation as invalid
        </button>
        <button type="reset">Reset</button>
      </Form.Root>
      <p role="status">{pending ? 'Validation pending' : 'No validation pending'}</p>
      <output>Native change events: {nativeChanges}</output>
      <output>Matcher calls: {matcherCalls}</output>
    </>
  );
};

export const Cypress = () => {
  const [data, setData] = React.useState({});
  const [simulateServerErrors, setSimulateServerErrors] = React.useState(false);
  const [serverErrors, setServerErrors] = React.useState<{
    email?: boolean;
    pin?: boolean;
    global?: boolean;
  }>({});

  return (
    <>
      <Form.Root
        className={styles.form}
        onClearServerErrors={() => setServerErrors({})}
        onSubmit={async (event) => {
          event.preventDefault();

          setData({});

          const data = Object.fromEntries(new FormData(event.currentTarget));

          if (simulateServerErrors) {
            await wait(100);
            setServerErrors({ email: !data.email, pin: String(data.pin)[3] !== '9', global: true });
          }

          setData(data);
        }}
        onReset={() => setData({})}
      >
        <Form.Field name="name">
          <Form.Label>Name (required)</Form.Label>
          <Form.Control type="text" required />
          <Form.Message match="valueMissing" />
          <Form.Message match="valid">valid!</Form.Message>
        </Form.Field>

        <Form.Field name="age">
          <Form.Label>Age (0-99)</Form.Label>
          <Form.Control type="number" min="0" max="99" step="1" />
          <Form.Message match="rangeOverflow" />
          <Form.Message match="rangeUnderflow" />
          <Form.Message match="stepMismatch" />
        </Form.Field>

        <Form.Field name="email" serverInvalid={serverErrors.email}>
          <Form.Label>Email</Form.Label>
          <Form.Control type="email" />
          <Form.Message match="typeMismatch" />
          {serverErrors.email ? (
            <Form.Message>Email is actually required server side!</Form.Message>
          ) : null}
        </Form.Field>

        <Form.Field name="password">
          <Form.Label>Password</Form.Label>
          <Form.Control type="password" minLength={8} maxLength={16} />
          <Form.Message match="tooShort" />
          <Form.Message match="tooLong" />
        </Form.Field>

        <Form.Field name="pin" serverInvalid={serverErrors.pin}>
          <Form.Label>Pin (4 digits)</Form.Label>
          <Form.Control type="text" pattern="\d{4,4}" />
          <Form.Message match="patternMismatch" forceMatch={serverErrors.pin} />
        </Form.Field>

        <Form.Field name="secret">
          <Form.Label>Secret 1</Form.Label>
          <Form.Control type="text" />
          <Form.Message match={(value) => value !== 'shush'}>
            This value is not valid. Try “shush”.
          </Form.Message>
        </Form.Field>

        <Form.Field name="asyncSecret">
          <Form.Label>Secret 2</Form.Label>
          <Form.Control type="text" />
          <Form.Message
            match={async (value) => {
              await wait(100);
              return value !== 'shush';
            }}
          />
        </Form.Field>

        <Form.Field name="country">
          <Form.Label htmlFor="my-country">Country</Form.Label>
          <Form.Control id="my-country" type="text" pattern="France|Spain" />
          <Form.Message match="patternMismatch">Country should be "France" or "Spain"</Form.Message>
        </Form.Field>

        <Form.Submit>submit</Form.Submit>
        <button type="reset">reset</button>
      </Form.Root>
      <pre>Data: {JSON.stringify(data, null, 2)}</pre>

      <label>
        <input
          type="checkbox"
          checked={simulateServerErrors}
          onChange={(event) => setSimulateServerErrors(event.target.checked)}
        />{' '}
        Simulate server errors?
      </label>
    </>
  );
};

export const OutsideField = () => {
  return (
    <Form.Root
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        window.alert(JSON.stringify(Object.fromEntries(formData), null, 2));
      }}
    >
      {/* Messages declared ahead of (and outside) the control they describe. */}
      <Form.Message match="valueMissing" name="email">
        Please enter your email address.
      </Form.Message>
      <Form.Message match="typeMismatch" name="email">
        Please enter a valid email address.
      </Form.Message>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <Form.Label name="email" htmlFor="email">
          Email
        </Form.Label>
        <Form.Control
          id="email"
          name="email"
          type="email"
          required
          placeholder="rolli@example.com"
        />
      </div>

      <Form.ValidityState name="email">
        {(validity) => <pre>Email validity: {JSON.stringify(validity?.valid ?? null)}</pre>}
      </Form.ValidityState>

      <Form.Submit>Submit</Form.Submit>
      <button type="reset">Reset</button>
    </Form.Root>
  );
};

export const DisabledFieldset = () => {
  const [disabled, setDisabled] = React.useState(true);

  return (
    <form onSubmit={(event) => event.preventDefault()}>
      <label>
        <input
          type="checkbox"
          checked={disabled}
          onChange={(event) => setDisabled(event.currentTarget.checked)}
        />{' '}
        Disable fieldset
      </label>

      <fieldset disabled={disabled} style={{ display: 'grid', gap: 20, marginBlock: 20 }}>
        <legend>
          <Label.Root>
            <Checkbox.Root className={checkboxStyles.root}>
              <Checkbox.Indicator className={checkboxStyles.indicator} />
            </Checkbox.Root>{' '}
            In legend (never disabled)
          </Label.Root>
        </legend>

        <Label.Root>
          <Checkbox.Root className={checkboxStyles.root}>
            <Checkbox.Indicator className={checkboxStyles.indicator} />
          </Checkbox.Root>{' '}
          Checkbox
        </Label.Root>

        <Label.Root>
          <Switch.Root className={switchStyles.root}>
            <Switch.Thumb className={switchStyles.thumb} />
          </Switch.Root>{' '}
          Switch
        </Label.Root>

        <RadioGroup.Root className={radioGroupStyles.root} aria-label="Radio group">
          {['One', 'Two'].map((value) => (
            <Label.Root key={value}>
              <RadioGroup.Item className={radioGroupStyles.item} value={value}>
                <RadioGroup.Indicator className={radioGroupStyles.indicator} />
              </RadioGroup.Item>{' '}
              {value}
            </Label.Root>
          ))}
        </RadioGroup.Root>

        <Select.Root defaultValue="one">
          <Select.Trigger className={selectStyles.trigger} aria-label="Select">
            <Select.Value />
            <Select.Icon />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content className={selectStyles.content}>
              <Select.Viewport className={selectStyles.viewport}>
                <Select.Item className={selectStyles.item} value="one">
                  <Select.ItemText>One</Select.ItemText>
                </Select.Item>
                <Select.Item className={selectStyles.item} value="two">
                  <Select.ItemText>Two</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>

        <Slider.Root className={sliderStyles.root} defaultValue={[50]}>
          <Slider.Track className={sliderStyles.track}>
            <Slider.Range className={sliderStyles.range} />
          </Slider.Track>
          <Slider.Thumb className={sliderStyles.thumb} aria-label="Slider" />
        </Slider.Root>

        <OneTimePasswordField.Root aria-label="One-time password">
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.HiddenInput name="code" />
        </OneTimePasswordField.Root>
      </fieldset>

      <button type="submit">Submit</button>
    </form>
  );
};

export const CanceledReset = () => {
  const [isCanceled, setIsCanceled] = React.useState(true);

  return (
    <>
      <label>
        <input
          type="checkbox"
          checked={isCanceled}
          onChange={(event) => setIsCanceled(event.currentTarget.checked)}
        />{' '}
        Cancel reset
      </label>

      <Form.Root
        className={styles.form}
        style={{ display: 'grid', gap: 20, marginBlock: 20 }}
        onSubmit={(event) => event.preventDefault()}
        onReset={(event) => {
          if (isCanceled) {
            event.preventDefault();
          }
        }}
      >
        <Form.Field name="username">
          <Form.Label>Username</Form.Label>
          <Form.Control />
          <Form.Message match={(value) => value === 'taken'}>Username is taken</Form.Message>
        </Form.Field>

        <Label.Root>
          <Checkbox.Root className={checkboxStyles.root} name="checkbox">
            <Checkbox.Indicator className={checkboxStyles.indicator} />
          </Checkbox.Root>{' '}
          Checkbox
        </Label.Root>

        <Label.Root>
          <Switch.Root className={switchStyles.root} name="switch">
            <Switch.Thumb className={switchStyles.thumb} />
          </Switch.Root>{' '}
          Switch
        </Label.Root>

        <RadioGroup.Root
          className={radioGroupStyles.root}
          aria-label="Radio group"
          name="radio"
          defaultValue="One"
        >
          {['One', 'Two'].map((value) => (
            <Label.Root key={value}>
              <RadioGroup.Item className={radioGroupStyles.item} value={value}>
                <RadioGroup.Indicator className={radioGroupStyles.indicator} />
              </RadioGroup.Item>{' '}
              {value}
            </Label.Root>
          ))}
        </RadioGroup.Root>

        <Select.Root name="select" defaultValue="apple">
          <Select.Trigger className={selectStyles.trigger} aria-label="Select">
            <Select.Value />
            <Select.Icon />
          </Select.Trigger>
          <Select.Portal>
            <Select.Content className={selectStyles.content}>
              <Select.Viewport className={selectStyles.viewport}>
                <Select.Item className={selectStyles.item} value="apple">
                  <Select.ItemText>Apple</Select.ItemText>
                </Select.Item>
                <Select.Item className={selectStyles.item} value="banana">
                  <Select.ItemText>Banana</Select.ItemText>
                </Select.Item>
              </Select.Viewport>
            </Select.Content>
          </Select.Portal>
        </Select.Root>

        <Slider.Root className={sliderStyles.root} name="slider" defaultValue={[50]}>
          <Slider.Track className={sliderStyles.track}>
            <Slider.Range className={sliderStyles.range} />
          </Slider.Track>
          <Slider.Thumb className={sliderStyles.thumb} aria-label="Slider" />
        </Slider.Root>

        <NumberField.Root name="number" defaultValue={1}>
          <NumberField.Group>
            <NumberField.Decrement>-</NumberField.Decrement>
            <NumberField.Input aria-label="Number" />
            <NumberField.Increment>+</NumberField.Increment>
          </NumberField.Group>
          <NumberField.HiddenInput />
        </NumberField.Root>

        <OneTimePasswordField.Root aria-label="One-time password" name="code">
          <OneTimePasswordField.Input />
          <OneTimePasswordField.Input />
          <OneTimePasswordField.HiddenInput />
        </OneTimePasswordField.Root>

        <PasswordToggleField.Root>
          <PasswordToggleField.Input name="password" aria-label="Password" />
          <PasswordToggleField.Toggle>
            <PasswordToggleField.Slot visible="Hide" hidden="Show" />
          </PasswordToggleField.Toggle>
        </PasswordToggleField.Root>

        <button type="reset">Reset</button>
      </Form.Root>
    </>
  );
};

async function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
