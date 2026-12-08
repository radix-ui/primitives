import * as React from 'react';

type Machine<S> = { [k: string]: { [k: string]: S } };
type MachineState<T> = keyof T;
type MachineEvent<T> = keyof UnionToIntersection<T[keyof T]>;

// 🤯 https://fettblog.eu/typescript-union-to-intersection/
type UnionToIntersection<T> = (T extends any ? (x: T) => any : never) extends (x: infer R) => any
  ? R
  : never;

export function useStateMachine<M>(
  initialState: MachineState<M>,
  machine: M & Machine<MachineState<M>>,
) {
  const [state, setState] = React.useState(initialState);
  const stateRef = React.useRef(state);
  const machineRef = React.useRef(machine);

  // Events without a transition must not touch state: even a no-op update
  // from a layout effect counts toward React's nested update limit.
  // https://github.com/radix-ui/primitives/issues/4339
  const send = React.useCallback((event: MachineEvent<M>) => {
    const transitions = machineRef.current[stateRef.current] as any;
    const nextState: MachineState<M> | undefined = transitions[event];
    if (nextState !== undefined) {
      stateRef.current = nextState;
      setState(nextState);
    }
  }, []);

  return [state, send] as const;
}
