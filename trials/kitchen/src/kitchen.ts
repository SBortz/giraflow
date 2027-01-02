/** Puts the slices together. The names are those of the model */
import type { KitchenEvent, View } from './events';
import { command as placeOrder } from './slices/place-order';
import { command as grillPatties } from './slices/grill-patties';
import { command as finishBurger } from './slices/finish-burger';
import { command as handOverOrder } from './slices/hand-over-order';
import { view as grillBoard } from './slices/grill-board';
import { view as assemblyBoard } from './slices/assembly-board';
import { view as counterBoard } from './slices/counter-board';

export const commands = { PlaceOrder: placeOrder, GrillPatties: grillPatties, FinishBurger: finishBurger, HandOverOrder: handOverOrder };
export const views = { GrillBoard: grillBoard, AssemblyBoard: assemblyBoard, CounterBoard: counterBoard };
export const fold = <State>(view: View<State>, events: readonly KitchenEvent[]): State => events.reduce<State>((state, event) => view.evolve(state, event as any) ?? view.init(), view.init());
