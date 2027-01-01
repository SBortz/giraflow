/**
 * "Back" first closes what was opened last: the details, one place alone, the story. On a phone that is the usual way to
 * close something, and nobody wants to leave the whole page with it.
 */

import { onDestroy } from 'svelte';

/** Each has its own entry in the history of the browser */
const layers: (() => void)[] = [];
/** Entries that are taken back because something was closed in another way */
let ownSteps = 0;

window.addEventListener(
  'popstate',
  event => {
    if (ownSteps > 0) ownSteps--;
    else {
      const close = layers.pop();
      if (!close) return;
      close();
    }
    // Nothing else is to follow the address of the entry before, which can be another place in the timeline
    event.stopImmediatePropagation();
  },
  { capture: true }
);

export function closeWithBack(isOpen: () => boolean, close: () => void): void {
  // Inside of another page, "Back" belongs to that page
  if (window.parent !== window) return;
  let own: (() => void) | null = null;
  $effect(() => {
    const open = isOpen();
    if (open && !own) {
      own = () => close();
      layers.push(own);
      history.pushState(history.state, '', location.href);
    } else if (!open && own) {
      const index = layers.indexOf(own);
      own = null;
      // Otherwise it was closed with "Back", and the entry is gone already
      if (index < 0) return;
      layers.splice(index, 1);
      ownSteps++;
      history.back();
    }
  });
  // Somebody went to another tab, which has made its own entry
  onDestroy(() => {
    const index = own ? layers.indexOf(own) : -1;
    if (index >= 0) layers.splice(index, 1);
  });
}
