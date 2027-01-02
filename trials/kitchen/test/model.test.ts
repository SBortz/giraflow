/**
 * The model and the code say the same: the timeline and every scenario are played through with the real commands and views.
 * What is not built yet is listed as "todo". At the end, nothing may be left of these.
 */
import { createEventStore, InMemoryStorage } from 'boundlessdb/browser';
import { scenarios } from 'boundlessdb/testing';
import { describe, expect, it } from 'vitest';
import file from '../model.giraflow.json';
import { commands, consistency, views } from '../src/application';

const model = file as any, steps = model.timeline.filter((e: any) => e.type !== 'chapter').sort((a: any, b: any) => a.tick - b.tick);
const names = (type: string): string[] => [...new Set<string>(steps.filter((e: any) => e.type === type).map((e: any) => e.name))];
const event = (e: { event: string; data?: any }) => ({ type: e.event, data: e.data ?? {} });

for (const [kind, built] of [['command', commands], ['state', views]] as const) for (const name of names(kind)) if (!(name in built)) it.todo(`${name} is not built yet`);
it('has nothing that is not in the model', () => {
  for (const name of Object.keys(commands)) expect(names('command')).toContain(name);
  for (const name of Object.keys(views)) expect(names('state')).toContain(name);
  for (const name of Object.keys(consistency.eventTypes)) expect(names('event')).toContain(name);
});

/** A command that is not built yet lets its events happen as they are in the model. So every slice is tested in the story from its first minute */
it('plays the timeline, as far as it is built', async () => {
  const types = { ...Object.fromEntries(names('event').map(name => [name, { keys: [] }])), ...consistency.eventTypes };
  const store = createEventStore({ storage: new InMemoryStorage(), consistency: { ...consistency, eventTypes: types } }), all: any[] = [];
  let happened: any[] = [], expected: any[] = [];
  for (const { type, name, tick, example = {}, producedBy } of steps) {
    if (type === 'command') {
      expect(happened).toEqual(expected);
      const model = steps.filter((e: any) => e.type === 'event' && e.producedBy === `${name}-${tick}`).map(({ name, example = {} }: any) => ({ type: name, data: example }));
      if (name in commands) happened = (await store.execute(commands[name](example))).events.map(({ type, data }: any) => ({ type, data }));
      else { happened = model; if (model.length) await store.append(model, null); }
      all.push(...happened); expected = [];
    } else if (type === 'event' && producedBy) expected.push({ type: name, data: example });
    else if (type === 'event') { await store.append([{ type: name, data: example }], null); all.push({ type: name, data: example }); }
    else if (type === 'state' && name in views) expect(all.reduce((state, event) => views[name].evolve(state, event) ?? views[name].init(), views[name].init()), `${name} @${tick}`).toEqual(example);
  }
  expect(happened).toEqual(expected);
});

const { given } = scenarios({ consistency });
for (const { name, type, scenarios: cases } of model.specifications ?? []) describe.runIf(name in (type === 'state' ? views : commands))(name, () => {
  it.each(cases as any[])('$name', async ({ steps }) => {
    const before: any[] = [];
    for (const step of steps) {
      if (type === 'state') { before.push(...[step.given].flat().map(event)); await given(...before).project(views[name]).then(step.then); }
      else if (step.type === 'events-only') before.push(...step.events.map(event));
      else if (step.fails) await given(...before).when(commands[name](step.when ?? {})).thenError(step.fails);
      else { const events = step.produces.map(event); await given(...before).when(commands[name](step.when ?? {})).then(...events); before.push(...events); }
    }
  });
});
