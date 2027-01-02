/**
 * A page with the timeline in it can tell the story itself: with ?steered, the steps are only marked here, and the page
 * around it says when the next one comes. Then it can show the same step in its own way, for example in a 3D scene or in a
 * film, and the timeline is what somebody chooses a step or a chapter with.
 *
 * From here:  { giraflow: 'ready' }, { giraflow: 'go', tick, name } when somebody has chosen a step, 'play' and 'pause'
 * From there: { giraflow: 'at', tick, name?, isPlaying? } and { giraflow: 'show', model, wireframes? } for a model without an address
 */
export interface Place {
  tick: number;
  /** Several elements can have the same tick */
  name?: string;
}

export const isSteered = new URLSearchParams(location.search).has('steered') && window.parent !== window;

export function tellPage(what: 'ready' | 'go' | 'play' | 'pause', place?: Place): void {
  // It gets nothing that it has not brought itself, so it does not matter who it is
  if (window.parent !== window) window.parent.postMessage({ giraflow: what, ...place }, '*');
}

type Message = { giraflow: unknown } & Record<string, unknown>;
const listeners = new Set<(message: Message) => void>();
/** Where the story is. It may be said before the model is there */
let latest: Message | null = null;

// Only the page around it may say anything. The wireframes are pages too, and strangers
addEventListener('message', ({ data, source }) => {
  if (source !== window.parent || source === window || typeof data !== 'object' || data === null || !('giraflow' in data)) return;
  if (data.giraflow === 'at') latest = data;
  for (const hear of listeners) hear(data);
});

export function hearPage(hear: (message: Message) => void): () => void {
  listeners.add(hear);
  if (latest) hear(latest);
  return () => listeners.delete(hear);
}
