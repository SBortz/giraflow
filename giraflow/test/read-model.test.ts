import * as fs from 'node:fs';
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
      { type: 'actor', name: '(no name)', tick: 0, readsView: [] },
      { type: 'state', name: 'S', tick: 3, sourcedFrom: [] },
    ]);
    expect(model!.specifications).toEqual([
      { name: 'S', type: 'state', scenarios: [{ name: '(no name)', steps: [] }] },
    ]);
    expect(() => buildSliceViewModel(model!)).not.toThrow();
  });

  it('copes with a wrong value in any place', () => {
    const example = fs.readFileSync('../example-giraflows/coloring-wishlist.giraflow.json', 'utf-8');
    const wrong = [undefined, null, 5, 'text', [], {}, [null], [5]];
    const spoil = (place: any) => {
      for (const key of Object.keys(place)) {
        const right = place[key];
        for (const value of wrong) {
          place[key] = value;
          const { model, error } = readModel(JSON.stringify(root));
          if (model) buildSliceViewModel(model);
          else expect(error).toBeTruthy();
        }
        place[key] = right;
        // The first two of a list are enough
        if (typeof right === 'object' && right !== null && (!Array.isArray(place) || Number(key) < 2)) spoil(right);
      }
    };
    const root = JSON.parse(example);
    root.timeline = root.timeline.filter((el: any, i: number, all: any[]) => all.findIndex(o => o.type === el.type) === i);
    root.timeline[0].attachments = [{ type: 'note', label: 'a', content: 'b' }];
    spoil(root);
  });

  it('keeps everything it does not know', () => {
    const { model } = readModel('﻿{"name":"x","owner":"me","timeline":[{"type":"event","name":"E","tick":1,"note":"n"}]}');
    expect(model).toMatchObject({ owner: 'me', timeline: [{ note: 'n' }] });
  });
});
