/** Tells a timeline step by step */

import { getCardLines } from './card-text';
import type { ChapterPart, Connection, TimelineItem } from './models';
import type { Chapter, TimelineElement } from './types';

export interface StoryStep {
  id: string;
  element: TimelineElement;
  /** From where an arrow leads here, the nearest first */
  sources: string[];
  /** Only what cannot be seen anyway: what somebody has written about the step, or what has changed. Often nothing */
  text: string;
  /** Only at its first step */
  chapter?: Chapter & { number: number };
  /** How long it takes to look at it, without hurry */
  duration: number;
}

const MAX_VALUES = 4;

export function tellStory(items: TimelineItem[], connections: Connection[], chapters: ChapterPart[] = []): StoryStep[] {
  const beginning = new Map(chapters.flatMap(({ number, chapter, items: [first] }) => (chapter ? [[first.id, { ...chapter, number }]] : [])));
  const order = new Map(items.map((item, i) => [item.id, i]));
  const shownBefore = new Map<string, unknown>();
  return items.map(({ id, element }) => {
    const sources = connections
      .filter(c => c.to === id && order.has(c.from))
      .map(c => c.from)
      .sort((a, b) => order.get(b)! - order.get(a)!);
    let text = element.note ?? '';
    if (element.type === 'state') {
      if (!text && shownBefore.has(element.name)) text = listChanges(shownBefore.get(element.name), element.example);
      shownBefore.set(element.name, element.example);
    }
    const hasScreen = element.type === 'actor' && !!element.wireframes?.length;
    const lines = Math.min(8, getCardLines(element, 46).length);
    const chapter = beginning.get(id);
    const toRead = text.length + (chapter ? chapter.name.length + (chapter.note?.length ?? 0) : 0);
    return { id, element, sources, text, chapter, duration: 2400 + lines * 350 + toRead * 45 + (hasScreen ? 1500 : 0) };
  });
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
