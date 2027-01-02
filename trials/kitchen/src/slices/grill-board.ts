import type { View } from '../events';

/** What is left to grill. The grill does not need to know who has ordered */
export const view: View<{ pattiesToGrill: number }> = {
  name: 'GrillBoard',
  init: () => ({ pattiesToGrill: 0 }),
  evolve: (state, { type, data }) => {
    switch (type) {
      case 'OrderPlaced': return { pattiesToGrill: state.pattiesToGrill + data.burgers };
      case 'PattiesGrilled': return { pattiesToGrill: state.pattiesToGrill - data.count };
      default: return state;
    }
  },
};
