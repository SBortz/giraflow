import type { View } from '../kit';
import type { ShopEvent } from '../events';
// Customer pages project one repair's events.
export const RepairStatus: View = {
  name: 'RepairStatus',
  init: () => ({ bike: '', status: '', price: 0 }),
  evolve: (state, { type, data }: ShopEvent) => {
    if (type === 'BikeCheckedIn') return { bike: data.bike, status: 'In progress', price: data.price };
    if (type === 'ExtraCostAccepted') return { ...state, price: data.total };
    if (type === 'RepairFinished') return { ...state, status: 'Ready' };
    return state;
  },
};
