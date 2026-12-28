import * as React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, it, expect } from 'vitest';
import { useId } from './use-id';

// Regression tests for https://github.com/radix-ui/primitives/issues/4339
describe('useId', () => {
  afterEach(cleanup);

  it('does not exceed the update depth limit in a list that grows from an effect', () => {
    function Item() {
      return <div role="listitem" id={useId()} />;
    }
    function List({ total }: { total: number }) {
      const [count, setCount] = React.useState(1);
      React.useEffect(() => {
        if (count < total) {
          setCount(count + 1);
        }
      }, [count, total]);
      return (
        <div role="list">
          {Array.from({ length: count }, (_, index) => (
            <Item key={index} />
          ))}
        </div>
      );
    }
    render(<List total={100} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(100);
  });
});
