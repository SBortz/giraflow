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
const words = (steps: ReturnType<typeof story>) =>
  steps.map(({ text }) => text.map(part => (typeof part === 'string' ? part : part.name)).join(''));

it('tells the kitchen', () => {
  const kitchen = JSON.parse(fs.readFileSync('../example-giraflows/kitchen.giraflow.json', 'utf-8'));
  for (const element of kitchen.timeline) delete element.note;
  const steps = story(JSON.stringify(kitchen));
  expect(words(steps).slice(0, 8)).toEqual([
    'Guest sends PlaceOrder.',
    'PlaceOrder with table 2, burgers 1.',
    'OrderPlaced has happened: order A, table 2, burgers 1.',
    'GrillBoard shows pattiesToGrill 1.',
    'Grill sees GrillBoard, and sends GrillPatties.',
    'GrillPatties with count 1.',
    'PattiesGrilled has happened: count 1.',
    'GrillBoard changes: pattiesToGrill 1 → 0.',
  ]);
  // Each step after the first has an arrow that leads to it
  expect(steps.slice(1).filter(s => s.sources.length === 0)).toEqual([]);
  expect(Math.min(...steps.map(s => s.duration))).toBeGreaterThan(3000);
});

it('says what somebody has written instead, and copes with everything else', () => {
  const timeline = [
    { type: 'actor', name: 'A', tick: 1, readsView: [], note: 'A hungry guest comes in.' },
    { type: 'state', name: 'S', tick: 2, sourcedFrom: [], example: [] },
    { type: 'state', name: 'S', tick: 3, sourcedFrom: [], example: [1, 2] },
    { type: 'state', name: 'S', tick: 4, sourcedFrom: [], example: [1, 2] },
    { type: 'event', name: 'E', tick: 5, system: 'Bank', example: { a: null, b: { c: 1 }, d: 'x'.repeat(60), e: [], f: 1 } },
    { type: 'command', name: 'C', tick: 6 },
  ];
  expect(words(story(JSON.stringify({ timeline })))).toEqual([
    'A hungry guest comes in.',
    'S is still empty.',
    'S changes: nothing → 2 entries.',
    'S stays as it was.',
    `E has happened: a nothing, b 1 value, d ${'x'.repeat(39)}…, e nothing and more. It comes from Bank.`,
    'C is on its way.',
  ]);
});
