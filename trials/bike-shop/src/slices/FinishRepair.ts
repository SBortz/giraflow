import type { Command } from 'boundlessdb/browser';
import { Refused, type Job, type ShopEvent } from '../events';
type State = 'closed' | 'pending' | 'open';
export const FinishRepair = ({ repair }: Job): Command<ShopEvent, State> => ({
  query: (q) => q.matchKeys({ repair }),
  init: () => 'closed',
  evolve: (_, { type }) => {
    if (type === 'RepairFinished') return 'closed';
    if (type === 'ExtraCostReported') return 'pending';
    return 'open';
  },
  decide: (state) => {
    if (state === 'pending') throw new Refused('The customer has not answered yet');
    if (state === 'closed') throw new Refused('No open repair');
    return [{ type: 'RepairFinished', data: { repair } }];
  },
});
