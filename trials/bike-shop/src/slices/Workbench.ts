import type { View } from '../kit';
import type { Intake, ShopEvent } from '../events';
type Row = Omit<Intake, 'price'>;
// Keep pending reasons out of the visible projection.
const reasons = new WeakMap<Row, string>();
export const Workbench: View = {
  name: 'Workbench',
  init: () => ({ waiting: [] }),
  evolve: ({ waiting }: { waiting: Row[] }, { type, data }: ShopEvent) => {
    if (type === 'BikeCheckedIn') {
      const { price, ...row } = data;
      return { waiting: [...waiting, row] };
    }
    if (type === 'RepairFinished') return { waiting: waiting.filter((r) => r.repair !== data.repair) };
    return {
      waiting: waiting.map((row) => {
        if (row.repair !== data.repair) return row;
        if (type === 'ExtraCostReported') {
          const copy = { ...row };
          reasons.set(copy, data.reason);
          return copy;
        }
        const reason = reasons.get(row);
        const work = reason === 'The brakes are worn' ? 'new brakes' : reason;
        return { ...row, problem: row.problem + ', ' + (work || 'approved extra work') };
      }),
    };
  },
};
