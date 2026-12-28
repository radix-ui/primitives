import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createCollection } from './collection-legacy';

const [Collection, useCollection] = createCollection<HTMLLIElement, { value: string }>('Test');

let getItems: ReturnType<typeof useCollection>;

function GetItems() {
  const getCollectionItems = useCollection(undefined);
  React.useEffect(() => {
    getItems = getCollectionItems;
  }, [getCollectionItems]);
  return null;
}

function Item({ value }: { value: string }) {
  return (
    <Collection.ItemSlot scope={undefined} value={value}>
      <li>{value}</li>
    </Collection.ItemSlot>
  );
}

describe('legacy createCollection', () => {
  afterEach(cleanup);

  it('returns items in DOM order when an item is inserted before existing items', () => {
    function Test({ values }: { values: string[] }) {
      return (
        <Collection.Provider scope={undefined}>
          <Collection.Slot scope={undefined}>
            <ul>
              {values.map((value) => (
                <Item key={value} value={value} />
              ))}
            </ul>
          </Collection.Slot>
          <GetItems />
        </Collection.Provider>
      );
    }

    const rendered = render(<Test values={['b', 'c']} />);
    expect(getItems().map((item) => item.value)).toEqual(['b', 'c']);

    rendered.rerender(<Test values={['a', 'b', 'c']} />);
    expect(getItems().map((item) => item.value)).toEqual(['a', 'b', 'c']);
  });

  it('returns items in DOM order when existing items are reordered', () => {
    function Test({ values }: { values: string[] }) {
      return (
        <Collection.Provider scope={undefined}>
          <Collection.Slot scope={undefined}>
            <ul>
              {values.map((value) => (
                <Item key={value} value={value} />
              ))}
            </ul>
          </Collection.Slot>
          <GetItems />
        </Collection.Provider>
      );
    }

    const rendered = render(<Test values={['a', 'b', 'c']} />);
    rendered.rerender(<Test values={['c', 'a', 'b']} />);

    expect(getItems().map((item) => item.value)).toEqual(['c', 'a', 'b']);
  });

  it('returns items rendered outside of the collection element first, in registration order', () => {
    const container = document.createElement('ul');

    render(
      <Collection.Provider scope={undefined}>
        <Collection.Slot scope={undefined}>
          <ul>
            <Item value="a" />
            <Item value="b" />
          </ul>
        </Collection.Slot>
        {ReactDOM.createPortal(
          <>
            <Item value="outside 1" />
            <Item value="outside 2" />
          </>,
          container,
        )}
        <GetItems />
      </Collection.Provider>,
    );

    expect(getItems().map((item) => item.value)).toEqual(['outside 1', 'outside 2', 'a', 'b']);
  });

  it('returns no items when the collection element is not rendered', () => {
    render(
      <Collection.Provider scope={undefined}>
        <ul>
          <Item value="a" />
        </ul>
        <GetItems />
      </Collection.Provider>,
    );

    expect(getItems()).toEqual([]);
  });
});
