import type { View } from '../events';

/** One entry in `next` is one burger that still has to be assembled, the oldest order first */
type AssemblyBoard = { pattiesReady: number; next: { order: string; table: number }[] };

export const view: View<AssemblyBoard> = {
  name: 'AssemblyBoard',
  init: () => ({ pattiesReady: 0, next: [] }),
  evolve: (state, { type, data }) => {
    switch (type) {
      case 'OrderPlaced': {
        const burgers = Array.from({ length: data.burgers }, () => ({ order: data.order, table: data.table }));
        return { ...state, next: [...state.next, ...burgers] };
      }
      case 'PattiesGrilled':
        return { ...state, pattiesReady: state.pattiesReady + data.count };
      case 'BurgerFinished': {
        const done = state.next.findIndex(burger => burger.order === data.order);
        return { pattiesReady: state.pattiesReady - 1, next: state.next.filter((_, i) => i !== done) };
      }
      default:
        return state;
    }
  },
};
