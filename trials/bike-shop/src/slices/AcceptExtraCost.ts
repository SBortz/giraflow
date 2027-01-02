import type { Command } from 'boundlessdb/browser';
import { Refused, type Job, type ShopEvent } from '../events';
type State = { price?: number; extra?: number };
export const AcceptExtraCost = ({ repair }: Job): Command<ShopEvent, State> => ({
  query: (q) => q.matchKeys({ repair }),
  init: () => ({}),
  evolve: (s, { type, data }) => {
    if (type === 'BikeCheckedIn') return { price: data.price };
    if (type === 'ExtraCostReported') return { ...s, extra: data.extra };
    return {};
  },
  decide: ({ price, extra }) => {
    if (price === undefined || extra === undefined) throw new Refused('No quote awaiting approval');
    return [{ type: 'ExtraCostAccepted', data: { repair, total: Math.round((price + extra) * 100) / 100 } }];
  },
});
