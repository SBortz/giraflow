/**
 * From the text of a model file to something the views can show
 *
 * A model is work in progress, so it may be incomplete at any time. What is missing gets a harmless value here, so that
 * no view has to expect it. The text itself is never changed by this.
 */

import type { GiraflowModel, TimelineElement } from './types.js';

export interface ReadModel {
  /** null if there is nothing to show */
  model: GiraflowModel | null;
  error: string | null;
}

const TYPES = ['event', 'state', 'actor', 'command'];

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const objects = (value: unknown) => (Array.isArray(value) ? value.filter(isObject) : []);
const strings = (value: unknown) =>
  Array.isArray(value) ? value.filter(item => typeof item === 'string') : [];
const text = (value: unknown, otherwise: string) =>
  typeof value === 'string' && value !== '' ? value : otherwise;

export function readModel(content: string): ReadModel {
  let parsed: unknown;
  try {
    // Some editors begin the file with a byte order mark
    parsed = JSON.parse(content.replace(/^﻿/, ''));
  } catch (error) {
    return { model: null, error: error instanceof Error ? error.message : String(error) };
  }
  if (!isObject(parsed)) return { model: null, error: 'A model has to be a JSON object' };
  if (!Array.isArray(parsed.timeline)) {
    return { model: null, error: 'The model has no "timeline", which has to be a list' };
  }

  const timeline = objects(parsed.timeline)
    .filter(element => TYPES.includes(element.type as string))
    .map(element => {
      const common = {
        ...element,
        name: text(element.name, '(no name)'),
        tick: typeof element.tick === 'number' ? element.tick : 0,
        note: typeof element.note === 'string' && element.note !== '' ? element.note : undefined,
        ...('attachments' in element && { attachments: objects(element.attachments) }),
        ...('wireframes' in element && { wireframes: strings(element.wireframes) }),
      };
      if (element.type === 'state') {
        return { ...common, sourcedFrom: strings(element.sourcedFrom) };
      }
      if (element.type === 'actor') {
        const readsView = strings([element.readsView].flat()).filter(name => name !== '');
        return { ...common, readsView };
      }
      return common;
    })
    // The tick decides, not the place in the file. With the same tick, the place does
    .sort((a, b) => a.tick - b.tick) as unknown as TimelineElement[];

  const chapters = objects(parsed.timeline)
    .filter(element => element.type === 'chapter')
    .map(({ name, tick, note }) => ({
      name: text(name, '(no name)'),
      tick: typeof tick === 'number' ? tick : 0,
      note: typeof note === 'string' && note !== '' ? note : undefined,
    }))
    .sort((a, b) => a.tick - b.tick);

  const specifications = objects(parsed.specifications).map(specification => ({
    ...specification,
    scenarios: objects(specification.scenarios).map(scenario => ({
      ...scenario,
      name: text(scenario.name, '(no name)'),
      steps: objects(scenario.steps),
    })),
  }));

  return {
    model: {
      ...parsed,
      name: text(parsed.name, 'Untitled'),
      timeline,
      chapters,
      specifications,
    } as unknown as GiraflowModel,
    error: null,
  };
}
