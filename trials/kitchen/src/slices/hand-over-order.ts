import type { KitchenCommand } from '../events';

/** The counter hands over an order. The model names no reason to refuse, so the decision needs no state (see QUESTIONS.md) */
export const command = (data: { order: string }): KitchenCommand<null> => ({
  query: q => q.matchKeys({ order: data.order }),
  init: () => null,
  evolve: state => state,
  decide: () => [{ type: 'OrderHandedOver', data: { order: data.order } }],
});
