/** Tells a timeline step by step, in words that come from the model */

import type { Connection, TimelineItem } from './models';
import type { TimelineElement } from './types';

export interface StoryStep {
  id: string;
  element: TimelineElement;
  /** From where an arrow leads here, the nearest first */
  sources: string[];
  /** Around the name: "Grill sees GrillBoard and sends GrillPatties" */
  text: StoryPart[];
  /** How long it takes to read, without hurry */
  duration: number;
}

export type StoryPart = string | { name: string; type: TimelineElement['type'] };

const MAX_VALUES = 4;

export function tellStory(items: TimelineItem[], connections: Connection[]): StoryStep[] {
  const order = new Map(items.map((item, i) => [item.id, i]));
  const shownBefore = new Map<string, unknown>();
  return items.map(({ id, element }) => {
    const sources = connections
      .filter(c => c.to === id && order.has(c.from))
      .map(c => c.from)
      .sort((a, b) => order.get(b)! - order.get(a)!);
    const text = element.note ? [element.note] : describe(element, shownBefore);
    if (element.type === 'state') shownBefore.set(element.name, element.example);
    const letters = text.map(part => (typeof part === 'string' ? part : part.name)).join('').length;
    return { id, element, sources, text, duration: 2600 + letters * 45 };
  });
}

function describe(element: TimelineElement, shownBefore: Map<string, unknown>): StoryPart[] {
  const me = { name: element.name, type: element.type };
  switch (element.type) {
    case 'actor': {
      const sees = element.readsView.flatMap((name, i): StoryPart[] => [i > 0 ? ' and ' : ' sees ', { name, type: 'state' }]);
      const sends: StoryPart[] = element.sendsCommand
        ? [sees.length > 0 ? ', and sends ' : ' sends ', { name: element.sendsCommand, type: 'command' }]
        : [];
      return [me, ...sees, ...sends, '.'];
    }
    case 'command': {
      const values = listValues(element.example);
      return [me, values ? ` with ${values}.` : ' is on its way.'];
    }
    case 'event': {
      const values = listValues(element.example);
      const from = element.system ? ` It comes from ${element.system}.` : '';
      return [me, values ? ` has happened: ${values}.` : ' has happened.', from].filter(part => part !== '');
    }
    case 'state': {
      if (shownBefore.has(element.name)) {
        const changes = listChanges(shownBefore.get(element.name), element.example);
        return [me, changes ? ` changes: ${changes}.` : ' stays as it was.'];
      }
      const values = listValues(element.example);
      return [me, values ? ` shows ${values}.` : ' is still empty.'];
    }
  }
}

/** "table 2, burgers 1" */
function listValues(example: unknown): string {
  if (example === undefined || example === null) return '';
  if (typeof example !== 'object') return short(example);
  if (Array.isArray(example)) return example.length === 0 ? '' : short(example);
  const entries = Object.entries(example);
  const shown = entries.slice(0, MAX_VALUES).map(([key, value]) => `${key} ${short(value)}`);
  return shown.join(', ') + (entries.length > MAX_VALUES ? ' and more' : '');
}

/** "pattiesToGrill 1 → 0" */
function listChanges(before: unknown, after: unknown): string {
  const isPlain = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
  if (!isPlain(before) || !isPlain(after)) {
    return JSON.stringify(before) === JSON.stringify(after) ? '' : `${short(before)} → ${short(after)}`;
  }
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter(key => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
    .slice(0, MAX_VALUES)
    .map(key => {
      const [a, b] = [short(before[key]), short(after[key])];
      // The number of entries can be the same, although they are different
      return a === b ? `${key} is different` : `${key} ${a} → ${b}`;
    })
    .join(', ');
}

function short(value: unknown): string {
  if (value === undefined || value === null) return 'nothing';
  if (Array.isArray(value)) return value.length === 0 ? 'nothing' : value.length === 1 ? '1 entry' : `${value.length} entries`;
  if (typeof value === 'object') {
    const count = Object.keys(value).length;
    return count === 1 ? '1 value' : `${count} values`;
  }
  const text = String(value);
  return text.length > 40 ? `${text.slice(0, 39)}…` : text;
}
