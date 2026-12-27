import * as fs from 'node:fs';
import { expect, it } from 'vitest';
import { buildConnections } from '../src/client/lib/models/connections.js';
import { buildTimelineViewModel } from '../src/client/lib/models/timeline-model.js';
import { tellStory } from '../src/client/lib/story.js';
import { readModel } from '../src/shared/read-model.js';

function story(content: string) {
  const { items } = buildTimelineViewModel(readModel(content).model);
  return tellStory(items, buildConnections(items));
}
it('goes from arrow to arrow, and only says what cannot be seen', () => {
  const kitchen = JSON.parse(fs.readFileSync('../example-giraflows/kitchen.giraflow.json', 'utf-8'));
  for (const element of kitchen.timeline) delete element.note;
  const steps = story(JSON.stringify(kitchen));
  expect(steps.filter(s => s.text).map(s => `${s.element.name}: ${s.text}`)).toEqual([
    'GrillBoard: pattiesToGrill 1 → 0',
    'CounterBoard: ready 1 entry → nothing',
  ]);
  // Each step after the first has an arrow that leads to it
  expect(steps.slice(1).filter(s => s.sources.length === 0)).toEqual([]);
  expect(steps[1].sources).toEqual([steps[0].id]);
  expect(Math.min(...steps.map(s => s.duration))).toBeGreaterThan(2000);
});

it('says what somebody has written, and copes with everything else', () => {
  const state = (tick: number, example: unknown) => ({ type: 'state', name: 'S', tick, sourcedFrom: [], example });
  const timeline = [
    { type: 'actor', name: 'A', tick: 1, readsView: [], note: 'A hungry guest comes in.' },
    state(2, []),
    state(3, [1, 2]),
    state(4, [1, 2]),
    state(5, { a: null, b: { c: 1 }, d: 'x'.repeat(60) }),
    state(6, { a: 1, b: { c: 2 }, d: 'y' }),
  ];
  expect(story(JSON.stringify({ timeline })).map(s => s.text)).toEqual([
    'A hungry guest comes in.',
    '',
    'nothing → 2 entries',
    '',
    '2 entries → 3 values',
    `a nothing → 1, b is different, d ${'x'.repeat(39)}… → y`,
  ]);
});
