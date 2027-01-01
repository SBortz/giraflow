import { describe, expect, it } from 'vitest';
import { type CardLine, cutLines, getCardLines, lettersFor, wrapName } from '../src/client/lib/card-text.js';
import { buildConnections, buildPath, filterItems, findParts, focusOn, partKey } from '../src/client/lib/models/connections.js';
import { buildTimelineViewModel } from '../src/client/lib/models/timeline-model.js';
import { readModel } from '../src/shared/read-model.js';

const timeline = [
  { type: 'state', name: 'Menu', tick: 1, sourcedFrom: ['PriceChanged'] },
  { type: 'actor', name: 'Guest', tick: 2, role: 'Customer', readsView: 'Menu', sendsCommand: 'Order' },
  { type: 'command', name: 'Order', tick: 3 },
  { type: 'event', name: 'Ordered', tick: 4, producedBy: 'Order-3' },
  { type: 'state', name: 'Board', tick: 5, sourcedFrom: ['Ordered', 'Cooked'] },
  { type: 'actor', name: 'Cook', tick: 6, readsView: ['Board', 'Unknown'], sendsCommand: 'Finish' },
  { type: 'command', name: 'Finish', tick: 7 },
  { type: 'event', name: 'Cooked', tick: 8, producedBy: 'Finish-7' },
  { type: 'event', name: 'PriceChanged', tick: 9, system: 'Prices' },
  { type: 'state', name: 'Board', tick: 10, sourcedFrom: ['Ordered', 'Cooked'] },
  { type: 'state', name: 'Menu', tick: 11, sourcedFrom: ['PriceChanged'] },
];
const { items } = buildTimelineViewModel(readModel(JSON.stringify({ timeline })).model);
const connections = buildConnections(items);
const ticks = (ids: Iterable<string>) => [...ids].map(id => Number(id.replace('tick-', ''))).sort((a, b) => a - b);

it('connects the nearest places, and not every place with the same name', () => {
  expect(connections.map(({ from, to, type }) => `${ticks([from])} ${type} ${ticks([to])}`)).toEqual([
    '1 state 2',
    '2 actor 3',
    '3 command 4',
    '4 event 5',
    '5 state 6',
    '6 actor 7',
    '7 command 8',
    '8 event 10', // not 4 again, because the board has shown it at 5
    '9 event 11',
  ]);
});

it('follows a path in both directions', () => {
  const { before, after } = buildPath(connections, 'tick-5');
  expect(ticks(before)).toEqual([1, 2, 3, 4]);
  expect(ticks(after)).toEqual([6, 7, 8, 10]);
});

describe('the filter', () => {
  const filter = (...names: string[]) => {
    const chosen = findParts(items).filter(p => names.includes(p.name)).map(partKey);
    return ticks(filterItems(items, connections, new Set(chosen)).map(i => i.id));
  };

  it('offers roles, actors without a role, and systems', () => {
    expect(findParts(items).map(partKey)).toEqual(['role Customer', 'actor Cook', 'system Prices']);
  });

  it('shows what somebody sees, what they do, and what comes of it', () => {
    expect(filter('Customer')).toEqual([1, 2, 3, 4]);
    expect(filter('Cook')).toEqual([5, 6, 7, 8]);
    expect(filter('Prices')).toEqual([9, 11]);
    expect(filter('Customer', 'Prices')).toEqual([1, 2, 3, 4, 9, 11]);
    expect(filter()).toHaveLength(items.length);
  });
});

describe('one place alone', () => {
  const focus = (id: string) => {
    const { items: shown, connections: lines } = focusOn(id, false, items, connections)!;
    return { shown: ticks(shown.map(i => i.id)), lines: lines.map(({ from, to }) => [...ticks([from]), ...ticks([to])]) };
  };

  it('a view has every event since the beginning, not only the new ones', () => {
    expect(focus('tick-10')).toEqual({ shown: [4, 8, 10], lines: [[4, 10], [8, 10]] });
    expect(focus('tick-5')).toEqual({ shown: [4, 5, 6], lines: [[4, 5], [5, 6]] });
  });

  it('a command has who sends it and what comes of it, and the others what they are connected with', () => {
    expect(focus('tick-3').shown).toEqual([2, 3, 4]);
    expect(focus('tick-4').shown).toEqual([2, 3, 4, 5]);
    expect(focus('tick-6').shown).toEqual([5, 6, 7, 8]);
    expect(ticks(focusOn('tick-5', true, items, connections)!.items.map(i => i.id))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 10]);
    expect(focusOn('tick-99', false, items, connections)).toBeNull();
  });
});

const written = (lines: CardLine[]) =>
  lines.map(line => line.reduce((text, span) => text.padEnd(span.at) + span.text, ''));
const view = (example: Record<string, unknown>) => ({ type: 'state' as const, name: 'S', tick: 1, sourcedFrom: [], example });

it('cards show everything that is in the example, and what type it has', () => {
  const state = view({ ready: 1, next: [{ order: 'A', isToGo: true }, 'B'], none: [], by: { name: 'Kim' } });
  const lines = getCardLines(state, 30);
  expect(written(lines)).toEqual([
    'ready  1',
    'next   2 entries',
    '  – order   "A"',
    '    isToGo  true',
    '  – "B"',
    'none   empty',
    'by',
    '  name  "Kim"',
  ]);
  expect(lines[0].map(span => span.kind)).toEqual(['key', 'number']);
  expect(lines[2].map(span => span.kind)).toEqual(['muted', 'key', 'string']);
  expect(lines[3].map(span => span.kind)).toEqual(['key', 'boolean']);
  expect(written(cutLines(lines, 3))).toEqual(['ready  1', 'next   2 entries', '+6 more']);
  expect(cutLines(lines, 8)).toEqual(lines);
});

it('long values and names go on in the next line, and nothing gets lost', () => {
  const state = view({ note: 'The hose of the dishwasher burst', aVeryLongNameOfAField: 7, anotherVeryLongNameOfAField: 'text', key: 'x'.repeat(40) });
  const lines = getCardLines(state, 30);
  expect(written(lines).slice(0, 5)).toEqual([
    'note  "The hose of the', '      dishwasher burst"', 'aVeryLongNameOfAField  7', 'anotherVeryLongNameOfAField', '  "text"',
  ]);
  expect(written(lines).slice(5).join('').match(/x/g)).toHaveLength(40);
  for (const line of written(lines)) expect(line.length).toBeLessThanOrEqual(30);
});

it('cards are as wide as most of them need', () => {
  const short = view({ id: 'A' });
  const long = view({ policyHolderId: 'person-551-2071-1204' });
  expect(lettersFor([])).toBe(30);
  expect(lettersFor([long, ...Array<typeof short>(30).fill(short)])).toBe(30);
  expect(lettersFor([long, long])).toBe(38);
});

it('a long name breaks between its words', () => {
  const wrap = (name: string) => wrapName(name, part => part.length <= 18);
  expect(wrap('ItemAdded')).toEqual(['ItemAdded']);
  expect(wrap('CartPublicationFailed')).toEqual(['CartPublication', 'Failed']);
  expect(wrap('SendPDFToAccountingDepartment')).toEqual(['SendPDFTo', 'Accounting', 'Department']);
  expect(wrap('The automation takes over')).toEqual(['The automation', 'takes over']);
  expect(wrap('Donaudampfschifffahrtsgesellschaft')).toEqual(['Donaudampfschifffahrtsgesellschaft']);
});

it('an actor says what it reads and sends', () => {
  const actor = { type: 'actor' as const, name: 'A', tick: 1, readsView: ['ActivePoliciesOfPolicyHolder', 'Menu'], sendsCommand: 'AddItem' };
  expect(written(getCardLines(actor, 30))).toEqual([
    'reads  ActivePoliciesOfPolicy', '       Holder', '       Menu', 'sends  AddItem',
  ]);
});
