/**
 * Information completeness: does everything that somebody sees come from somewhere, and is it used?
 *
 * Nobody has to connect fields for this. A model tells one concrete story, so the names and the values in the examples
 * say where something comes from. What cannot be known is not asked: these are questions, and each is meant to be worth
 * an answer. A scenario that shows the field answers it, and so does a note that names it.
 */

import type { Problem } from './check-model.js';
import { inputsOf, isHtml } from './check-wireframes.js';

/** One element, and the fields that the question is about */
export interface Question extends Problem {
  element: { type: string; name: string; tick: number };
  fields: string[];
}

interface Element {
  index: number;
  type: string;
  name: string;
  tick: number;
  fields: Field[];
  data: Record<string, any>;
}

interface Field {
  /** The nearest name: "orderId" of "orders.0.orderId" */
  name: string;
  /** All names that lead to it */
  path: string[];
  value: unknown;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Everything in an example that has a value. An empty list or a zero at the beginning is no information */
function fieldsOf(value: unknown, path: string[] = []): Field[] {
  if (Array.isArray(value)) return value.flatMap(entry => fieldsOf(entry, path));
  if (isObject(value)) return Object.entries(value).flatMap(([key, inner]) => fieldsOf(inner, [...path, key]));
  if (path.length === 0 || value === null || value === undefined || value === '' || value === 0 || value === false) return [];
  return [{ name: path.at(-1)!, path, value }];
}

/** When something happens is always known, and nobody has to enter it */
const isTime = ({ name, value }: Field) =>
  /(?:^at$|At$|_at$|^date$|Date$|^time$|Time$|^timestamp$)/.test(name) || (typeof value === 'string' && /^\d{4}-\d\d-\d\dT|^\d\d:\d\d:\d\d$/.test(value));
const isId = ({ name }: Field) => /(?:^|[a-z_])(?:id|Id|ID|uuid|key)$/.test(name);

/** "ShiftLead" is the "Shift lead" */
const bare = (value: unknown) => String(value).toLowerCase().replace(/[^\p{L}\d]/gu, '');

/** What is known at a place, by its name and by its value */
class Known {
  private readonly names = new Set<string>();
  private readonly values = new Set<unknown>();

  constructor(elements: Element[]) {
    for (const { fields, data } of elements) {
      for (const { value } of fields) this.values.add(value);
      // Also those without a value, and keys like in { "wireless-mouse": 5 }
      for (const name of keysOf(data.example)) this.names.add(name);
    }
  }

  has({ name, path, value }: Field): boolean {
    return (
      this.names.has(name) ||
      this.values.has(value) ||
      // { "wireless-mouse": 5 } and { "productId": "wireless-mouse" } say the same
      this.names.has(String(value)) ||
      path.some(key => this.values.has(key))
    );
  }

  hasValue(value: unknown): boolean {
    return this.values.has(value);
  }
}

function keysOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysOf);
  return isObject(value) ? Object.entries(value).flatMap(([key, inner]) => [key, ...keysOf(inner)]) : [];
}

/** @param files The text of the wireframes, as for checkWireframes(). Without them, nobody knows what actors enter */
export function checkCompleteness(json: unknown, files: ReadonlyMap<string, string | null> = new Map()): Question[] {
  if (!isObject(json) || !Array.isArray(json.timeline)) return [];
  const elements = json.timeline
    .flatMap((data, index): Element[] =>
      isObject(data) && typeof data.type === 'string' && typeof data.name === 'string' && typeof data.tick === 'number'
        ? [{ index, type: data.type, name: data.name, tick: data.tick, fields: fieldsOf(data.example), data }]
        : []
    )
    .sort((a, b) => a.tick - b.tick);
  const of = (type: string) => elements.filter(e => e.type === type);
  const [events, views, actors, commands] = [of('event'), of('state'), of('actor'), of('command')];
  const shown = fieldsInScenarios(json.specifications);

  /** By type, name and field. The same element is there several times, and if one place is clear, the others are too */
  const questions = new Map<string, { element: Element; field: Field; about: string }>();
  const clear = new Set<string>();
  const decide = (element: Element, field: Field, isClear: boolean, about = '') => {
    const key = `${element.type} ${element.name} ${field.name}`;
    // What a command carries stands in all of its scenarios, and that does not say how somebody knows it
    const isAnswered = (element.type !== 'command' && shown.has(key)) || (typeof element.data.note === 'string' && element.data.note.includes(field.name));
    if (isClear || isAnswered) clear.add(key);
    else if (!questions.has(key)) questions.set(key, { element, field, about });
  };
  const without = (list: Element[]) => list.some(e => e.data.example === undefined || e.data.example === null);

  // What a view shows comes from its events
  for (const view of views) {
    const names = Array.isArray(view.data.sourcedFrom) ? view.data.sourcedFrom : [];
    const sources = events.filter(e => names.includes(e.name));
    // If nobody has said yet what is in an event, it may be there
    if (sources.length === 0 || names.some(name => !sources.some(e => e.name === name)) || without(sources)) continue;
    const known = new Known(sources.filter(e => e.tick <= view.tick));
    const later = new Known(sources);
    for (const field of view.fields) {
      decide(view, field, known.has(field) || isTime(field), later.has(field) ? 'later' : '');
    }
  }

  // What an event says comes from its command, or is known from before. It may bring a new identity
  const commandOf = new Map(commands.map(c => [`${c.name}-${c.tick}`, c]));
  for (const event of events) {
    const command = commandOf.get(event.data.producedBy);
    if (!command || without([command])) continue;
    const known = new Known([command, ...events.filter(e => e.tick < event.tick)]);
    for (const field of event.fields) {
      decide(event, field, known.has(field) || isTime(field) || isId(field) || isNewIdentity(field, event, elements), command.name);
    }
  }

  // What a command carries is seen or entered by the actor who sends it
  for (const command of commands) {
    const actor = actors.filter(a => a.data.sendsCommand === command.name && a.tick <= command.tick).at(-1);
    const pages: unknown[] = Array.isArray(actor?.data.wireframes) ? actor!.data.wireframes : [];
    const texts = pages.map(page => (typeof page === 'string' && isHtml(page) ? files.get(page) : undefined));
    const inputs = texts.map(text => (typeof text === 'string' ? inputsOf(text) : null));
    if (!actor || inputs.length === 0 || inputs.includes(null)) continue;
    const names = [actor.data.readsView ?? []].flat();
    const seen = names.flatMap(name => views.filter(v => v.name === name && v.tick <= actor.tick).at(-1) ?? []);
    if (without(seen)) continue;
    const known = new Known(seen);
    const entered = new Set(inputs.flatMap(paths => paths!.map(path => path.split('.').at(-1)!)));
    const before = new Known(events.filter(e => e.tick < actor.tick));
    for (const field of command.fields) {
      const isSelf = [actor.name, actor.data.role].some(own => own && bare(own) === bare(field.value));
      // A new one is made up by the program. One that is there already has to come from somewhere
      const isNew = (isId(field) || isNewIdentity(field, command, elements)) && !before.hasValue(field.value);
      decide(command, field, known.has(field) || field.path.some(key => entered.has(key)) || isTime(field) || isSelf || isNew, actor.name);
    }
  }

  const problems = new Map<string, { element: Element; about: string; fields: string[]; kind: string }>();
  for (const [key, { element, field, about }] of questions) {
    if (clear.has(key)) continue;
    const group = `${element.type} ${element.name} ${about}`;
    const problem = problems.get(group) ?? { element, about, fields: [], kind: element.type };
    problem.fields.push(field.name);
    problems.set(group, problem);
  }

  // What somebody enters is for somebody: a view shows it, an event or another command works with it
  const entries = new Map<string, { element: Element; fields: Set<string> }>();
  const used = new Known(views);
  for (const command of commands) {
    if (without(views)) break;
    // Where the story is not told to its end, somebody may still need it
    const results = events.filter(e => e.data.producedBy === `${command.name}-${command.tick}`);
    if (!views.some(v => results.some(e => v.tick >= e.tick && Array.isArray(v.data.sourcedFrom) && v.data.sourcedFrom.includes(e.name)))) continue;
    for (const field of command.fields) {
      const key = `command ${command.name} ${field.name}`;
      const isUsed = used.has(field) || isTime(field) || isId(field) || shown.has(key) || elements.some(e => typeof e.data.note === 'string' && e.data.note.includes(field.name));
      if (isUsed || (questions.has(key) && !clear.has(key))) continue;
      const entry = entries.get(command.name) ?? { element: command, fields: new Set() };
      entries.set(command.name, entry);
      entry.fields.add(field.name);
    }
  }

  const hints = [...problems.values()].map(({ element, about, fields, kind }) => {
    const [what, them] = [listed(fields), fields.length > 1 ? 'them' : 'it'];
    const message =
      kind === 'state'
        ? about
          ? `${what}: the events that say this come only later`
          : `Where ${fields.length > 1 ? 'do' : 'does'} ${what} come from? No event of this view says ${them}`
        : kind === 'event'
          ? `Where ${fields.length > 1 ? 'do' : 'does'} ${what} come from? ${about} does not carry ${them}, and nothing before says ${them}`
          : `How does ${about} know ${what}? Nobody enters ${them}, and no view that ${about} reads shows ${them}`;
    return questionAbout(element, fields, message);
  });
  for (const { element, fields } of entries.values()) {
    const names = [...fields];
    hints.push(questionAbout(element, names, `Who needs ${listed(names)}? No view shows ${names.length > 1 ? 'them' : 'it'}`));
  }
  return hints.sort((a, b) => a.element.tick - b.element.tick);
}

const questionAbout = ({ index, type, name, tick }: Element, fields: string[], message: string): Question => ({
  path: ['timeline', index, 'example'],
  label: `${name} @${tick}`,
  message,
  element: { type, name, tick },
  fields,
});

/** A short text that is here for the first time, and that others refer to later: { "order": "A" } */
function isNewIdentity({ name, value }: Field, { tick }: Element, elements: Element[]): boolean {
  if (typeof value !== 'string' || value.length > 40 || /\s/.test(value)) return false;
  const has = (e: Element) => e.fields.some(f => f.name === name && f.value === value);
  const after = elements.filter(e => e.tick > tick && e.type !== 'state');
  // If the story is not told any further yet, nobody knows whether others refer to it
  return !elements.some(e => e.tick < tick && has(e)) && (after.length === 0 || after.some(has));
}

/** "state Cart totalPrice": what the scenarios of an element show. They say how it comes about */
function fieldsInScenarios(specifications: unknown): Set<string> {
  const shown = new Set<string>();
  const visit = (value: unknown, owner: string) => {
    if (Array.isArray(value)) value.forEach(entry => visit(entry, owner));
    else if (isObject(value)) {
      for (const [key, inner] of Object.entries(value)) {
        shown.add(`${owner} ${key}`);
        if (typeof value.event === 'string' && key === 'data') visit(inner, `event ${value.event}`);
        visit(inner, owner);
      }
    }
  };
  for (const specification of Array.isArray(specifications) ? specifications : []) {
    if (isObject(specification)) visit(specification.scenarios, `${specification.type} ${specification.name}`);
  }
  return shown;
}

function listed(names: string[]): string {
  const quoted = names.map(name => `"${name}"`);
  if (quoted.length > 5) return `${quoted.slice(0, 4).join(', ')} and ${quoted.length - 4} more`;
  return quoted.length > 1 ? `${quoted.slice(0, -1).join(', ')} and ${quoted.at(-1)}` : quoted[0];
}
