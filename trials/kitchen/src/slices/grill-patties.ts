import { Refused, type KitchenCommand } from '../events';

/** The cook has grilled patties: not more than were ordered and are not grilled yet */
export const command = ({ count }: { count: number }): KitchenCommand<{ toGrill: number }> => ({
  query: q => q.matchType('OrderPlaced', 'PattiesGrilled'),
  init: () => ({ toGrill: 0 }),
  evolve: (state, { type, data }) => {
    switch (type) {
      case 'OrderPlaced': return { toGrill: state.toGrill + data.burgers };
      case 'PattiesGrilled': return { toGrill: state.toGrill - data.count };
      default: return state;
    }
  },
  decide: ({ toGrill }) => {
    if (count < 1 || count > toGrill) throw new Refused('Nothing to grill');
    return [{ type: 'PattiesGrilled', data: { count } }];
  },
});
