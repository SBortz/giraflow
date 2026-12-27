import * as fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildTableViewModel } from '../src/client/lib/models/table-model.js';
import { getReadingActors } from '../src/client/lib/models/slice-model.js';
import { readModel } from '../src/shared/read-model.js';
import { buildSliceViewModel, exportSlicesToJson } from '../src/shared/slice-builder.js';

const event = (name: string, tick: number, more = {}) => ({ type: 'event', name, tick, example: { at: tick }, ...more });
const command = (name: string, tick: number) => ({ type: 'command', name, tick });
const state = (tick: number, example: unknown, sourcedFrom = ['Added', 'Reset']) => ({
  type: 'state', name: 'Tasks', tick, sourcedFrom, example,
});
const model = (timeline: unknown[], specifications: unknown[] = []) =>
  readModel(JSON.stringify({ name: 'M', timeline, specifications })).model!;
const scenario = (name: string, ...args: Parameters<typeof model>) =>
  buildSliceViewModel(model(...args)).slices.find(s => s.name === name)!.scenarios[0] as any;

describe('Timeline Scenario of a state', () => {
  it('has every event between two places, in the order of their ticks', () => {
    const { initialState, steps } = scenario('Tasks', [
      state(10, []),
      event('Reset', 40),
      event('Added', 20),
      event('Other', 25),
      event('Added', 30),
      state(50, ['c']),
      event('Added', 60),
      state(70, ['c', 'd']),
    ]);
    expect(initialState).toEqual([]);
    expect(steps).toEqual([
      {
        given: [
          { event: 'Added', data: { at: 20 } },
          { event: 'Added', data: { at: 30 } },
          { event: 'Reset', data: { at: 40 } },
        ],
        then: ['c'],
      },
      { given: { event: 'Added', data: { at: 60 } }, then: ['c', 'd'] },
    ]);
  });

  it('counts an event with the same tick as after the state, and starts before zero', () => {
    const { steps } = scenario('Tasks', [event('Added', -5), state(0, 1), event('Added', 0), state(10, 2)]);
    expect(steps.map((s: any) => s.given.data.at)).toEqual([-5, 0]);
  });

  it('shows a change without an event, but not the same state again', () => {
    const { steps } = scenario('Tasks', [state(1, 'a'), state(2, 'a'), state(3, 'b')]);
    expect(steps).toEqual([{ given: [], then: 'b' }]);
  });
});

describe('Timeline Scenario of a command', () => {
  it('has every event once, also between the command and what it produced', () => {
    const { rows } = scenario('Add', [
      event('A', -1),
      command('Add', 10),
      event('Between', 15),
      event('Added', 20, { producedBy: 'Add-10', example: 0 }),
      command('Add', 30),
    ]);
    expect(rows).toEqual([
      { type: 'events-only', events: [{ event: 'A', data: { at: -1 } }] },
      { type: 'command', command: { name: 'Add' }, producedEvents: [{ event: 'Added', data: 0 }] },
      { type: 'events-only', events: [{ event: 'Between', data: { at: 15 } }] },
      { type: 'command', command: { name: 'Add' }, producedEvents: [] },
    ]);
  });
});

it('takes the scenarios of all specifications for the same name', () => {
  const specification = (name: string) => ({ name: 'Add', type: 'command', scenarios: [{ name, steps: [] }] });
  const [slice] = buildSliceViewModel(model([command('Add', 1)], [specification('one'), specification('two')])).slices;
  expect(slice.scenarios.map(s => s.name)).toEqual(['Timeline Scenario', 'one', 'two']);
  expect(slice.specScenarioCount).toBe(2);
});

it('knows who reads a view, also if somebody reads several', () => {
  const actor = (name: string, readsView: unknown) => ({ type: 'actor', name, tick: 5, readsView });
  const slices = buildSliceViewModel(model([state(1, 1), actor('One', 'Tasks'), actor('Both', ['X', 'Tasks']), actor('None', 'X')]));
  expect(getReadingActors(slices, 'Tasks').map(a => a.name)).toEqual(['One', 'Both']);
});

it('lists every event a view has anywhere', () => {
  const table = buildTableViewModel(model([state(1, 1, ['A']), state(2, 2, ['B', 'A'])]));
  expect(table.states[0].sourcedFrom).toEqual(['A', 'B']);
});

it('loses no event of a view in the examples', () => {
  const folder = '../example-giraflows/';
  for (const file of fs.readdirSync(folder).filter(f => f.endsWith('.json'))) {
    const { timeline } = readModel(fs.readFileSync(folder + file, 'utf-8')).model!;
    const { slices } = buildSliceViewModel({ name: '', timeline });
    for (const slice of slices.filter(s => s.type === 'state')) {
      const last = slice.stateOccurrences.at(-1)!;
      const names = new Set(slice.stateOccurrences.flatMap(o => o.state.sourcedFrom));
      const expected = timeline.filter(e => e.type === 'event' && names.has(e.name) && e.tick < last.tick);
      const shown = (slice.scenarios[0] as any).steps.flatMap((s: any) => [s.given].flat());
      expect(shown.length, `${file} ${slice.name}`).toBe(expected.length);
    }
  }
});

it('is fast with a large model', () => {
  const timeline = Array.from({ length: 1000 }, (_, i) => [
    command(`Command${i % 200}`, i * 10),
    event(`Event${i % 200}`, i * 10 + 5, { producedBy: `Command${i % 200}-${i * 10}` }),
  ]).flat();
  const start = performance.now();
  buildSliceViewModel(model(timeline));
  expect(performance.now() - start).toBeLessThan(1000);
});

it('the slices next to the examples are up to date', () => {
  const folder = '../example-giraflows/';
  for (const name of fs.readdirSync(folder).filter(f => fs.existsSync(`${folder}${f}/slices.json`))) {
    const { slices } = buildSliceViewModel(readModel(fs.readFileSync(`${folder}${name}.json`, 'utf-8')).model!);
    expect(fs.readFileSync(`${folder}${name}/slices.json`, 'utf-8'), name).toBe(exportSlicesToJson(slices));
  }
});

it('the wireframes of the examples exist', () => {
  const folder = '../example-giraflows/';
  const missing = fs.readdirSync(folder).filter(f => f.endsWith('.json')).flatMap(file =>
    readModel(fs.readFileSync(folder + file, 'utf-8')).model!.timeline
      .flatMap(e => (e.type === 'actor' ? (e.wireframes ?? []) : []))
      .filter(wireframe => !fs.existsSync(`${folder}${file.replace('.json', '')}/${wireframe}`))
      .map(wireframe => `${file}: ${wireframe}`)
  );
  expect(missing).toEqual([]);
});
