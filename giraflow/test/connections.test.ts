import { describe, expect, it } from 'vitest';
import { getDetailLines } from '../src/client/lib/card-text.js';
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

it('cards with room show everything that is in the example', () => {
  const example = { ready: 1, next: [{ order: 'A', table: 2 }, 'B'], none: [], by: { name: 'Kim' } };
  const state = { type: 'state' as const, name: 'S', tick: 1, sourcedFrom: [], example };
  expect(getDetailLines(state, 20)).toEqual([
    'ready: 1', 'next:', '  - order: A', '    table: 2', '  - B', 'none: none', 'by:', '  name: Kim',
  ]);
  expect(getDetailLines(state, 3)).toEqual(['ready: 1', 'next:', '+6 more']);
});
