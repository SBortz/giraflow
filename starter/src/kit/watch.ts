/**
 * The place above, and the model as Giraflow shows it below. Both are always at the same step: the place says where it is,
 * and whoever chooses a step or a chapter in the timeline winds the place there, like a film.
 */
import model from '../../model.giraflow.json';
import { steps } from './model';

const timeline = document.querySelector<HTMLIFrameElement>('#timeline')!, place = document.querySelector('#place')!;
// While somebody builds, the page is loaded again with every change, and goes on where it was
const KEY = 'watching', before = JSON.parse(sessionStorage.getItem(KEY) ?? '{}');
let now: number = Math.min(before.now ?? 0, steps.length - 1), isPlaying: boolean = before.isPlaying ?? true, look: Record<string, string> = before.look ?? {};
addEventListener('pagehide', () => sessionStorage.setItem(KEY, JSON.stringify({ now, isPlaying, look })));
let shown: HTMLIFrameElement | undefined, coming: HTMLIFrameElement | undefined;

const tellTimeline = () => timeline.contentWindow!.postMessage({ giraflow: 'at', tick: steps[now].tick, name: steps[now].name, isPlaying }, '*');
const tellPlace = (message: object, to = shown) => to?.contentWindow!.postMessage(message, location.origin);

/** Time cannot run backwards, so a new place begins unseen, winds to the step, and takes over */
function begin(at: number) {
  coming?.remove();
  coming = document.createElement('iframe');
  coming.className = 'coming'; coming.title = 'The place where the software is used';
  coming.src = `place.html?${new URLSearchParams({ at: String(at), ...look })}`;
  place.append(coming);
}
function go(to: number) {
  const back = to <= now || !!coming;
  now = to; tellTimeline();
  if (back) begin(to); else tellPlace({ wind: to });
}
function play(plays: boolean) { isPlaying = plays; tellPlace({ play: plays }); }

addEventListener('message', ({ data, source }) => {
  if (source === timeline.contentWindow) {
    if (data.giraflow === 'ready') {
      // The model stays in this browser. Giraflow only shows it
      timeline.contentWindow!.postMessage({ giraflow: 'show', model }, '*'); tellTimeline();
    }
    if (data.giraflow === 'go') go(steps.findIndex(({ tick, name }) => tick === data.tick && name === data.name));
    if (data.giraflow === 'play' || data.giraflow === 'pause') play(data.giraflow === 'play');
  }
  if (source === coming?.contentWindow && data.ready) {
    shown?.remove(); shown = coming; coming = undefined;
    shown!.className = ''; tellPlace({ play: isPlaying });
  }
  if (source === shown?.contentWindow) {
    if (data.step !== undefined && !coming) { now = data.step; tellTimeline(); }
    // So that a new place begins with the same
    if (data.look) look = data.look;
    // The story is over. Whoever presses play sees it from the beginning
    if (data.over) { isPlaying = false; tellTimeline(); }
  }
});
addEventListener('keydown', event => {
  const action = { ' ': () => { play(!isPlaying); tellTimeline(); }, ArrowRight: () => go(Math.min(now + 1, steps.length - 1)), ArrowLeft: () => go(Math.max(0, now - 1)) }[event.key];
  if (action) { event.preventDefault(); action(); }
});

timeline.src = `${import.meta.env.VITE_GIRAFLOW ?? 'https://www.giraflow.dev/embed'}?steered&theme=dark`;
begin(now);
