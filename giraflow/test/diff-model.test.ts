import { describe, expect, it } from 'vitest';
import { diffModels } from '../src/shared/diff-model.js';
import { readModel } from '../src/shared/read-model.js';

const event = (name: string, tick: number, example?: unknown) => ({ type: 'event', name, tick, example });
const model = (timeline: unknown[], specifications: unknown[] = []) =>
  readModel(JSON.stringify({ name: 'M', timeline, specifications })).model!;
const diff = (...[a, b]: Parameters<typeof diffModels>) =>
  diffModels(a, b).map(({ kind, element, what }) => `${kind} ${element.name} @${element.tick} ${what.join()}`.trim());

describe('diffModels', () => {
  it('says nothing about what only moved', () => {
    const before = model([event('A', 10), event('B', 20), event('A', 30)]);
    expect(diff(before, before)).toEqual([]);
    expect(diff(before, model([event('A', 10), event('New', 15), event('B', 30), event('A', 40)]))).toEqual(['new New @15']);
  });

  it('knows what is different', () => {
    const before = model([event('A', 10, { x: 1 }), event('A', 20, { x: 2 }), event('Old', 30), event('Gone', 40)]);
    const after = model([event('A', 10, { x: 1 }), event('A', 20, { x: 3 }), event('Renamed', 30), event('More', 50)]);
    expect(diff(before, after)).toEqual([
      'changed A @20 example',
      'changed Renamed @30 name',
      'new More @50',
      'removed Gone @40',
    ]);
  });

  it('counts scenarios to the command or view they belong to', () => {
    const order = { type: 'command', name: 'Order', tick: 1 };
    const specification = (steps: unknown[]) => ({ type: 'command', name: 'Order', scenarios: [{ name: 's', steps }] });
    const after = model([order], [specification([{ type: 'command', when: 1, fails: 'no' }])]);
    expect(diff(model([order], [specification([])]), after)).toEqual(['changed Order @1 scenarios']);
    expect(diff(model([order]), after)).toEqual(['changed Order @1 scenarios']);
    expect(diff(after, after)).toEqual([]);
  });

  it('is fast when an AI has written everything new', () => {
    const many = (n: number) => model(Array.from({ length: 2000 }, (_, i) => event(`E${i % 300}`, i, { n, i })));
    const start = performance.now();
    expect(diffModels(many(1), many(2))).toHaveLength(2000);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});
