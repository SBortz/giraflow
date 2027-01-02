import type { View } from '../kit';
import type { ShopEvent } from '../events';
export const PriceQuestion: View = {
  name: 'PriceQuestion',
  init: () => ({ repair: '', bike: '', reason: '', price: 0, extra: 0, total: 0 }),
  evolve: (state, { type, data }: ShopEvent) => {
    if (type === 'BikeCheckedIn') {
      const { repair, bike, price } = data;
      return { repair, bike, price, reason: '', extra: 0, total: price };
    }
    if (type !== 'ExtraCostReported' || data.repair !== state.repair) return state;
    const { extra, reason } = data;
    return { ...state, extra, reason, total: Math.round((state.price + extra) * 100) / 100 };
  },
};
