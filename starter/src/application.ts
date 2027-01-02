/**
 * The application: puts the slices together. The names are those of the model.
 * What is not in here yet is played from the model: its wireframes with its example values. So the film runs from the first
 * minute, and becomes the real software slice by slice.
 */
import type { Commands, Pages, Views } from './kit';
import { consistency } from './events';

/** PlaceOrder: placeOrder */
export const commands: Commands = {};
/** GrillBoard: grillBoard */
export const views: Views = {};
/** Guest: guestPage. If somebody has several pages, one for each command or view: 'Guest/PlaceOrder' */
export const pages: Pages = {};
export { consistency };
