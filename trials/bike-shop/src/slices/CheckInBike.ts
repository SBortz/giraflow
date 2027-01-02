import type { Command } from 'boundlessdb/browser';
import { Refused, type Intake, type ShopEvent } from '../events';
export const CheckInBike = (input: Omit<Intake, 'repair'>): Command<ShopEvent, number> => ({
  query: (q) => q.matchType('BikeCheckedIn'),
  init: () => 0,
  evolve: (n) => n + 1,
  decide: (n) => {
    const { bike, customer, problem, price } = input;
    if (!bike.trim() || !customer.trim() || !problem.trim())
      throw new Refused('Fill in the bike, customer and problem');
    if (!Number.isFinite(price) || price < 0 || Math.round(price * 100) / 100 !== price)
      throw new Refused('Enter a valid price');
    return [{ type: 'BikeCheckedIn', data: { repair: 'R-' + (n + 1), bike, customer, problem, price } }];
  },
});
