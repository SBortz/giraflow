import { expect, it } from 'vitest';
import { arrangeItems, buildTimelineViewModel } from '../src/client/lib/models/timeline-model.js';
import { feedbackFor } from '../src/shared/feedback.js';
import { readModel } from '../src/shared/read-model.js';

const event = (tick: number) => ({ type: 'event', name: `E${tick}`, tick, system: 'S', example: {} });
const chapter = (name: string, tick: number) => ({ type: 'chapter', name, tick });
const read = (...timeline: unknown[]) => readModel(JSON.stringify({ name: 'M', timeline })).model!;
const parts = (model: ReturnType<typeof read>) =>
  buildTimelineViewModel(model).chapters.map(part => [part.chapter?.name ?? null, part.items.map(i => i.element.tick)]);

it('puts everything into the chapter that began last, wherever it stands in the file', () => {
  expect(parts(read(event(30), chapter('B', 30), event(10), chapter('A', 5), event(40)))).toEqual([['A', [10]], ['B', [30, 40]]]);
});

it('has a part without a name before the first chapter, and leaves out empty ones', () => {
  expect(parts(read(event(1), chapter('Empty', 2), chapter('A', 5), event(5)))).toEqual([[null, [1]], ['A', [5]]]);
  expect(parts(read(event(1)))).toEqual([]);
});

it('keeps the chapters of what a filter leaves', () => {
  const model = read(chapter('A', 1), event(1), chapter('B', 2), event(2));
  const { items } = buildTimelineViewModel(model);
  expect(arrangeItems(items.slice(1), model.chapters).chapters.map(part => part.chapter?.name)).toEqual(['B']);
});

it('does not count chapters as elements', () => {
  const text = JSON.stringify({ name: 'M', timeline: [chapter('A', 1), event(1)] });
  expect(read(chapter('A', 1), event(1)).timeline).toHaveLength(1);
  const feedback = feedbackFor('m.giraflow.json', text, () => [], new Map());
  expect(feedback).toContain('Checked: 1 elements');
  expect(feedback).not.toContain('No example values');
});
