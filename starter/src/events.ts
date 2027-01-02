/** Everything that can happen, with the fields of the examples in the model, and what connects it */
import type { ConsistencyConfig } from 'boundlessdb/browser';

/** For each event type the keys that connect it with others: { eventTypes: { OrderPlaced: { keys: [{ name: 'order', path: 'data.order' }] } } } */
export const consistency: ConsistencyConfig = { eventTypes: {} };

/** The application says no. The message is the text of "fails" in the scenario */
export class Refused extends Error {}
