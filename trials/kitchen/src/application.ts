/** The application: puts the slices together. The names are those of the model */
import { consistency } from './events';
import type { Commands, Pages, Views } from './kit';
import { page as assembly } from './pages/finish-burger';
import { page as grill } from './pages/grill-patties';
import { page as counter } from './pages/hand-over-order';
import { page as guest } from './pages/place-order';
import { view as assemblyBoard } from './slices/assembly-board';
import { view as counterBoard } from './slices/counter-board';
import { command as finishBurger } from './slices/finish-burger';
import { view as grillBoard } from './slices/grill-board';
import { command as grillPatties } from './slices/grill-patties';
import { command as handOverOrder } from './slices/hand-over-order';
import { command as placeOrder } from './slices/place-order';

export const commands: Commands = { PlaceOrder: placeOrder, GrillPatties: grillPatties, FinishBurger: finishBurger, HandOverOrder: handOverOrder };
export const views: Views = { GrillBoard: grillBoard, AssemblyBoard: assemblyBoard, CounterBoard: counterBoard };
export const pages: Pages = {
  Guest: guest,
  Grill: see => grill(see.GrillBoard),
  Assembly: see => assembly(see.AssemblyBoard),
  Counter: see => counter(see.CounterBoard),
};
export { consistency };
