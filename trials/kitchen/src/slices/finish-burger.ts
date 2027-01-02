import type { KitchenCommand } from '../events';

/** The specification names no case in which the kitchen says no, so there is nothing to know and nothing to refuse (see QUESTIONS.md) */
export const command = (data: { order: string }): KitchenCommand<null> => ({
  query: q => q.matchKeys({ order: data.order }),
  init: () => null,
  evolve: state => state,
  decide: () => [{ type: 'BurgerFinished', data: { order: data.order } }],
});
