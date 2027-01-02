/**
 * The real application, in use: its store, its commands and its views. What is not built yet comes from the model: a command
 * lets its events happen, and a view shows its example
 */
import { createEventStore, InMemoryStorage, type Command, type StateProjection } from 'boundlessdb/browser';
import { commands, consistency, views } from '../application';
import { Refused } from '../events';
import { steps, type Data } from './model';

export type { Data };
export type Commands = Record<string, (data: any) => Command<any, any>>;
export type View = StateProjection<any, any>;
export type Views = Record<string, View>;
/** What stands inside of the page of an actor. `see` has the views by their names */
export type Page = (see: Data) => string;
export type Pages = Record<string, Page | undefined>;
export type Happened = { type: string; data: Data };

const types = Object.fromEntries(steps.filter(({ type }) => type === 'event').map(({ name }) => [name, { keys: [] }]));
const store = createEventStore({ storage: new InMemoryStorage(), consistency: { ...consistency, eventTypes: { ...types, ...consistency.eventTypes } } });
/** What every view shows now */
export const states: Data = Object.fromEntries(Object.entries(views).map(([name, view]) => [name, view.init()]));
export const happened: Happened[] = [];
const listeners = new Set<(event?: Happened) => void>();
/** Hears about every event, and about everything else that changes what can be seen */
export const listen = (listener: (event?: Happened) => void) => listeners.add(listener);

function note(events: readonly { type: string; data: any }[]) {
  for (const { type, data } of events) {
    const event = { type, data };
    for (const [name, view] of Object.entries(views)) states[name] = view.evolve(states[name], event as any) ?? view.init();
    happened.push(event);
    for (const listener of listeners) listener(event);
  }
}
export const isBuilt = (kind: 'command' | 'view', name: string) => name in (kind === 'command' ? commands : views);

/** How much of the model is real already. Whoever builds it can watch it grow */
export const built = (() => {
  const slices = new Set(steps.flatMap(({ type, name }) => type === 'command' || type === 'state' ? [`${type} ${name}`] : [])), done = [...slices].filter(slice => { const [type, name] = slice.split(' '); return isBuilt(type === 'command' ? 'command' : 'view', name); });
  return { done: done.length, all: slices.size };
})();

/** @param expected The events that follow in the model, for a command that is not built yet */
export async function send(command: string, data: Data, expected: Happened[] = []): Promise<string> {
  if (!isBuilt('command', command)) { await report(expected); return ''; }
  try { note((await store.execute(commands[command](data))).events); return ''; }
  catch (error) { if (error instanceof Refused) return error.message; throw error; }
}
/** Something has happened without a command: in another system, or because it is not built yet */
export async function report(events: Happened[]) { if (!events.length) return; await store.append(events, null); note(events); }
/** A view that is not built yet shows its example, as soon as the story is there */
export function showExample(name: string, example: unknown) {
  if (isBuilt('view', name)) return;
  states[name] = example;
  for (const listener of listeners) listener();
}
