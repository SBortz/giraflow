import { Refused, type KitchenCommand } from '../events';

/** The name of the nth order: A, B, … Z, AA, AB, … */
const letters = (n: number): string => (n > 26 ? letters(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26));

export const command = (data: { table: number; burgers: number }): KitchenCommand<{ orders: number }> => ({
  query: q => q.matchType('OrderPlaced'),
  init: () => ({ orders: 0 }),
  evolve: (state, { type }) => (type === 'OrderPlaced' ? { orders: state.orders + 1 } : state),
  decide: ({ orders }) => {
    if (!(data.burgers >= 1)) throw new Refused('Order at least one burger');
    return [{ type: 'OrderPlaced', data: { order: letters(orders + 1), table: data.table, burgers: data.burgers } }];
  },
});
