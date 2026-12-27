import { describe, expect, it } from 'vitest';
import { readModel } from '../src/shared/read-model.js';
import { buildSliceViewModel } from '../src/shared/slice-builder.js';

describe('readModel', () => {
  it.each([
    ['', /JSON/],
    ['{"name": ', /JSON/],
    ['[]', /object/],
    ['null', /object/],
    ['{"name": "x", "timelin": []}', /timeline/],
    ['{"timeline": {}}', /timeline/],
  ])('says what is wrong with %j', (content, error) => {
    const result = readModel(content);
    expect(result.model).toBeNull();
    expect(result.error).toMatch(error);
  });

  it('fills in what is missing, so that every view can show it', () => {
    const { model, error } = readModel(
      JSON.stringify({
        timeline: [
          null,
          'text',
          { type: 'unknown', name: 'X', tick: 1 },
          { type: 'state' },
          { type: 'actor', tick: '5' },
          { type: 'state', name: 'S', tick: 3, sourcedFrom: 'E' },
        ],
        specifications: [{ name: 'S', type: 'state', scenarios: [{}] }, 7],
      })
    );
    expect(error).toBeNull();
    expect(model!.name).toBe('Untitled');
    expect(model!.timeline).toEqual([
      { type: 'state', name: '(no name)', tick: 0, sourcedFrom: [] },
      { type: 'actor', name: '(no name)', tick: 0, readsView: '' },
      { type: 'state', name: 'S', tick: 3, sourcedFrom: [] },
    ]);
    expect(model!.specifications).toEqual([
      { name: 'S', type: 'state', scenarios: [{ name: '(no name)', steps: [] }] },
    ]);
    expect(() => buildSliceViewModel(model!)).not.toThrow();
  });

  it('keeps everything it does not know', () => {
    const { model } = readModel('﻿{"name":"x","owner":"me","timeline":[{"type":"event","name":"E","tick":1,"note":"n"}]}');
    expect(model).toMatchObject({ owner: 'me', timeline: [{ note: 'n' }] });
  });
});
