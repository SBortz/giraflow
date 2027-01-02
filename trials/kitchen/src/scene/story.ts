/** The timeline of the model, step by step, done by the actors. The model says what comes next, the real application says what has happened */
import model from '../../kitchen.giraflow.json';
import { actorOf, goOn, rest, settle, type Actor } from './actors';
import { happened, listen, states, type Data } from './app';
import { until, wait } from './time';

type Step = { type: 'chapter' | 'actor' | 'command' | 'event' | 'state'; name: string; note?: string; example?: Data; readsView?: string | string[]; sendsCommand?: string };
const timeline = model.timeline as Step[], count = timeline.filter(({ type }) => type !== 'chapter').length;
const kinds = { chapter: 'Chapter', actor: 'Actor', command: 'Command', event: 'Event', state: 'View' };

export const story = {
  chapter: model.name, note: model.description, kind: '', name: '', text: '', number: 0, count, over: false,
  /** Where the application and the model do not say the same */
  differs: [] as string[],
  /** Whose turn it is */
  actor: undefined as Actor | undefined,
  stopped: false, /** Stops again after this step */ once: false,
};

/** Values in words: "order A, table 2" */
const words = (value: unknown): string => Array.isArray(value) ? value.length ? value.map(words).join(' and ') : 'nothing'
  : value && typeof value === 'object' ? Object.entries(value).map(([name, some]) => `${name}${Array.isArray(some) ? ':' : ''} ${words(some)}`).join(', ') : String(value);
const same = (a: any, b: any): boolean => a === b || (!!a && !!b && typeof a === 'object' && typeof b === 'object' && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(key => same(a[key], b[key])));

/** Who looks at a view: whoever reads it next, or has read it last */
function reader(view: string, from: number) {
  const reads = ({ type, readsView }: Step) => type === 'actor' && [readsView].flat().includes(view), step = timeline.slice(from).find(reads) ?? timeline.slice(0, from).findLast(reads);
  return step && actorOf(step.name);
}

/** The view that is being told. Compared when its step begins, and again as soon as anything happens during it */
let view: Step | undefined;
function compare() {
  const shows = view && (states as Record<string, unknown>)[view.name];
  if (view && !same(shows, view.example)) story.differs.push(`${view.name} shows ${words(shows)}. In the model it is ${words(view.example)}.`);
}
listen(compare);

export async function tell() {
  /** So many of the things that have happened were told already */
  let told = 0;
  const command = (from: number) => timeline.slice(from).find(({ type }) => type === 'command')?.example;
  const first = actorOf(timeline.find(({ type }) => type === 'actor')!.name, command(0));
  first.look(); rest(first);
  for (const [i, step] of timeline.entries()) {
    const { type, name, note, example = {} } = step;
    if (type === 'chapter') { Object.assign(story, { chapter: name, note: note ?? '' }); await wait(1.5); continue; }
    Object.assign(story, { kind: kinds[type], name, text: type === 'actor' ? '' : words(example), number: story.number + 1 });

    if (type === 'state') story.actor = reader(name, i) ?? story.actor;
    if (type === 'actor') story.actor = actorOf(name, command(i));
    const actor = story.actor ?? first;
    view = undefined; rest(actor); await settle();

    if (type === 'state') {
      view = step; compare();
      await actor.look(name); await wait(1.5);
    }
    if (type === 'actor') { await actor.look(); await wait(0.7); }
    if (type === 'command') {
      const expected = timeline[i + 1], done = () => happened.slice(told).some(({ type, data }) => type === expected?.name && same(data, expected.example));
      if (!done() && actor.place.screen.touches(name, example).length) { await actor.work(example); await actor.look(); }
      await actor.place.press(name, example, done);
    }
    if (type === 'event') {
      const at = happened.findIndex((event, i) => i >= told && event.type === name), data = happened[at]?.data;
      if (at < 0) story.differs.push(`${name} did not happen.`); else told = at + 1;
      if (data && !same(data, example)) story.differs.push(`${name} says ${words(data)}. In the model it is ${words(example)}.`);
      await wait(1.5); await settle();
    }
    if (story.once) { story.once = false; story.stopped = true; await until(() => !story.stopped); }
  }
  view = undefined;
  Object.assign(story, { over: true, actor: undefined, chapter: 'And so it goes on', note: 'The story of the model is over. Now everybody looks at their view and does what is to be done there.' });
  rest(); goOn();
}
