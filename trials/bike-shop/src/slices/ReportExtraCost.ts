import type { Command } from 'boundlessdb/browser';
import { Refused, type Quote, type ShopEvent } from '../events';
export const ReportExtraCost = ({ repair, reason, extra }: Quote): Command<ShopEvent, boolean> => ({
  query: (q) => q.matchKeys({ repair }),
  init: () => false,
  evolve: (_, event) => event.type === 'BikeCheckedIn',
  decide: (open) => {
    if (!open) throw new Refused('This repair cannot take another quote');
    if (!reason.trim()) throw new Refused('Give a reason');
    if (!Number.isFinite(extra) || extra <= 0 || Math.round(extra * 100) / 100 !== extra)
      throw new Refused('Enter a valid extra cost');
    return [{ type: 'ExtraCostReported', data: { repair, reason, extra } }];
  },
});
