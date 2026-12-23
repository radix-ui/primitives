'use client';

import * as React from 'react';
import { Portal } from 'radix-ui';

export const ProvidedPortalContainer = () => {
  const [container, setContainer] = React.useState<Element | null>(null);
  return (
    <Portal.Provider container={container}>
      <div>
        <i ref={setContainer} />
        <Portal.Root>
          <span>This content is rendered in the container provided by `Portal.Provider`</span>
        </Portal.Root>
      </div>
    </Portal.Provider>
  );
};
