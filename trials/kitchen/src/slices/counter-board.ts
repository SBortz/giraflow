import type { View } from '../events';

type Ready = { order: string; table: number };
/** `waiting`: orders with unfinished burgers. Not part of the specified state, so it is left out when there are none */
type State = { ready: Ready[]; waiting?: (Ready & { missing: number })[] };

const board = (ready: Ready[], waiting: (Ready & { missing: number })[]): State => (waiting.length > 0 ? { ready, waiting } : { ready });

/** The orders that are ready for the counter: all burgers finished, not handed over yet */
export const view: View<State> = {
  name: 'CounterBoard',
  init: () => ({ ready: [] }),
  evolve: (state, { type, data }) => {
    const { ready, waiting = [] } = state;
    switch (type) {
      case 'OrderPlaced':
        return board(ready, [...waiting, { order: data.order, table: data.table, missing: data.burgers }]);
      case 'BurgerFinished': {
        const found = waiting.find(w => w.order === data.order);
        if (!found) return state;
        if (found.missing > 1) return board(ready, waiting.map(w => (w === found ? { ...w, missing: w.missing - 1 } : w)));
        return board([...ready, { order: found.order, table: found.table }], waiting.filter(w => w !== found));
      }
      case 'OrderHandedOver':
        return board(ready.filter(r => r.order !== data.order), waiting.filter(w => w.order !== data.order));
      default:
        return state;
    }
  },
};
