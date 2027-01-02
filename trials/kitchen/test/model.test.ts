/** The model and the code say the same: the timeline and every scenario are played through with the real commands and views */
import { readFileSync } from 'node:fs';
import { createEventStore, InMemoryStorage } from 'boundlessdb/browser';
import { scenarios } from 'boundlessdb/testing';
import { describe, expect, it } from 'vitest';
import { consistency, type KitchenEvent } from '../src/events';
import { commands as realCommands, fold, views as realViews } from '../src/kitchen';

const model: any = JSON.parse(readFileSync(new URL('../kitchen.giraflow.json', import.meta.url), 'utf8'));
const commands: Record<string, (data: any) => any> = realCommands, views: Record<string, any> = realViews;
const event = (e: { event: string; data: unknown }) => ({ type: e.event, data: e.data }) as KitchenEvent;

it('has the same commands, views and events', () => {
  const inModel = (type: string) => new Set(model.timeline.filter((e: any) => e.type === type).map((e: any) => e.name));
  expect(inModel('command')).toEqual(new Set(Object.keys(commands)));
  expect(inModel('state')).toEqual(new Set(Object.keys(views)));
  expect(inModel('event')).toEqual(new Set(Object.keys(consistency.eventTypes)));
});

it('plays the timeline', async () => {
  const store = createEventStore({ storage: new InMemoryStorage(), consistency }), all: KitchenEvent[] = [];
  let happened: any[] = [], expected: any[] = [];
  for (const { type, name, tick, example } of model.timeline) {
    if (type === 'command') {
      expect(happened).toEqual(expected);
      happened = (await store.execute(commands[name](example))).events.map(({ type, data }: any) => ({ type, data }));
      all.push(...happened); expected = [];
    } else if (type === 'event') expected.push({ type: name, data: example });
    else if (type === 'state') expect(fold(views[name], all), `${name} @${tick}`).toEqual(example);
  }
  expect(happened).toEqual(expected);
});

const { given } = scenarios({ consistency });
describe.each(model.specifications as any[])('$name', ({ name, type, scenarios: cases }) => {
  it.each(cases as any[])('$name', async ({ steps }) => {
    const before: KitchenEvent[] = [];
    for (const step of steps) {
      if (type === 'state') { before.push(...[step.given].flat().map(event)); await given(...before).project(views[name]).then(step.then); }
      else if (step.type === 'events-only') before.push(...step.events.map(event));
      else if (step.fails) await given(...before).when(commands[name](step.when)).thenError(step.fails);
      else { const events = step.produces.map(event); await given(...before).when(commands[name](step.when)).then(...events); before.push(...events); }
    }
  });
});
