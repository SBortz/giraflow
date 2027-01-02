/** Everything that can happen in the kitchen, and what connects it */
import type { Command, ConsistencyConfig, Event, StateProjection } from 'boundlessdb';

export type KitchenEvent =
  | Event<'OrderPlaced', { order: string; table: number; burgers: number }>
  | Event<'PattiesGrilled', { count: number }>
  | Event<'BurgerFinished', { order: string }>
  | Event<'OrderHandedOver', { order: string }>;

export type KitchenCommand<State> = Command<KitchenEvent, State>;
export type View<State> = StateProjection<KitchenEvent, State>;

const order = { name: 'order', path: 'data.order' } as const;
export const consistency: ConsistencyConfig = {
  eventTypes: { OrderPlaced: { keys: [order] }, PattiesGrilled: { keys: [] }, BurgerFinished: { keys: [order] }, OrderHandedOver: { keys: [order] } },
};

/** The kitchen says no. The message is for the person at the screen */
export class Refused extends Error {}
