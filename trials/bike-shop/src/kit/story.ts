/** The timeline of the model, step by step, done by the actors. The model says what comes next, the real application says what has happened */
import options from '../place';
import { actors, byName, type Actor } from './actors';
import { happened, isBuilt, listen, report, showExample, states, type Happened } from './app';
import { same, steps, viewsOf, type Step } from './model';
import { wait } from './time';

export const story = {
  step: -1, over: false,
  /** Where the application and the model do not say the same */
  differs: [] as string[],
  /** Whose turn it is */
  actor: undefined as Actor | undefined,
};
listen(event => { if (event) options.happens?.[event.type]?.(event.data, byName); });

const words = (value: unknown): string => Array.isArray(value) ? value.length ? value.map(words).join(' and ') : 'nothing'
  : value && typeof value === 'object' ? Object.entries(value).map(([name, some]) => `${name}${Array.isArray(some) ? ':' : ''} ${words(some)}`).join(', ') : String(value);

/** The step at which somebody looks at this view: the next one, or the last one before */
function reading(view: string, from: number) {
  const reads = (step: Step) => step.type === 'actor' && viewsOf(step).includes(view);
  return steps.slice(from).find(reads) ?? steps.slice(0, from).findLast(reads);
}
/** The view that is being told. Compared when its step begins, and again as soon as anything happens during it */
let view: Step | undefined;
function compare() {
  if (!view || !isBuilt('view', view.name) || same(states[view.name], view.example)) return;
  story.differs.push(`${view.name} shows ${words(states[view.name])}. In the model it is ${words(view.example)}.`);
}
listen(compare);

export async function tell() {
  /** So many of the things that have happened were told already */
  let told = 0;
  for (const [i, step] of steps.entries()) {
    const { type, name, tick, example } = step;
    story.step = i; view = undefined;
    const turn = type === 'actor' ? step : type === 'state' ? reading(name, i) : undefined;
    if (turn) story.actor = byName[turn.name];
    const { actor } = story;
    for (const one of actors) if (one !== actor) one.rest();
    if (type === 'state') { showExample(name, example); view = step; compare(); }
    await actor?.free();
    if (turn) actor!.screen.turnTo(turn);

    if (type === 'state') { await actor?.look(name); await wait(1); }
    if (type === 'actor') { await actor!.look(); await wait(step.sendsCommand ? 0.6 : 1.8); }
    if (type === 'command' && actor) {
      const expected: Happened[] = steps.slice(i + 1).filter(({ type, producedBy }) => type === 'event' && producedBy === `${name}-${tick}`).map(({ name, example = {} }) => ({ type: name, data: example }));
      const done = () => expected.length > 0 && expected.every(event => happened.slice(told).some(({ type, data }) => type === event.type && same(data, event.data)));
      if (!done()) await actor.work(name, example ?? {});
      await actor.press(name, example ?? {}, expected, done);
    }
    if (type === 'event') {
      // In another system, so there is no command for it
      if (!step.producedBy) await report([{ type: name, data: example ?? {} }]);
      const at = happened.findIndex((event, i) => i >= told && event.type === name), data = happened[at]?.data;
      if (at < 0) story.differs.push(`${name} did not happen.`); else told = at + 1;
      if (data && example && !same(data, example)) story.differs.push(`${name} says ${words(data)}. In the model it is ${words(example)}.`);
      await wait(0.8);
    }
  }
  view = undefined;
  Object.assign(story, { over: true, actor: undefined });
  for (const one of actors) one.rest();
}
