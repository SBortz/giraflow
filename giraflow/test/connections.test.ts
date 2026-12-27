import { describe, expect, it } from 'vitest';
import { buildConnections, buildPath, filterItems, findParts, partKey } from '../src/client/lib/models/connections.js';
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
