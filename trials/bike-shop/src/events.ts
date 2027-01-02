import type { ConsistencyConfig } from 'boundlessdb/browser';

export type Job = { repair: string };
export type Intake = Job & { bike: string; customer: string; problem: string; price: number };
export type Quote = Job & { reason: string; extra: number };
export type ShopEvent =
  | { type: 'BikeCheckedIn'; data: Intake }
  | { type: 'ExtraCostReported'; data: Quote }
  | { type: 'ExtraCostAccepted'; data: Job & { total: number } }
  | { type: 'RepairFinished'; data: Job };

const keys = [{ name: 'repair', path: 'data.repair' as const }];
export const consistency: ConsistencyConfig = {
  eventTypes: {
    BikeCheckedIn: { keys },
    ExtraCostReported: { keys },
    ExtraCostAccepted: { keys },
    RepairFinished: { keys },
  },
};
export class Refused extends Error {}
