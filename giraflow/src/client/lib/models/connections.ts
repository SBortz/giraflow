/**
 * Which place in the timeline leads to which
 *
 * The file refers to names, and a name can be in many places. What is meant is always the nearest one in time: an actor
 * sees the view as it was last shown, and a view shows what has happened since it was shown before.
 */

import type { TimelineElement } from '../types';
import type { ChapterPart, TimelineItem } from './timeline-model';

export interface Connection {
  /** Ids of timeline items */
  from: string;
  to: string;
  /** What it starts from. It says what the connection means */
  type: TimelineElement['type'];
}

/** @param items Sorted by tick, as buildTimelineViewModel() returns them */
export function buildConnections(items: TimelineItem[]): Connection[] {
  const places = new Map<string, TimelineItem[]>();
  for (const item of items) {
    const key = `${item.element.type} ${item.element.name}`;
    const known = places.get(key);
    if (known) known.push(item);
    else places.set(key, [item]);
  }
  const find = (type: string, name: string) => places.get(`${type} ${name}`) ?? [];
  const commands = new Map(
    items
      .filter(i => i.element.type === 'command')
      .map(i => [`${i.element.name}-${i.element.tick}`, i])
  );

  const connections: Connection[] = [];
  const connect = (from: TimelineItem | undefined, to: TimelineItem | undefined) => {
    if (from && to) connections.push({ from: from.id, to: to.id, type: from.element.type });
  };
  for (const item of items) {
    const { element } = item;
    if (element.type === 'event' && element.producedBy) {
      connect(commands.get(element.producedBy), item);
    } else if (element.type === 'state') {
      const shownBefore = find('state', element.name).filter(i => i.element.tick < element.tick).at(-1);
      const since = shownBefore?.element.tick ?? -Infinity;
      for (const name of new Set(element.sourcedFrom)) {
        find('event', name)
          .filter(e => e.element.tick >= since && e.element.tick < element.tick)
          .forEach(event => connect(event, item));
      }
    } else if (element.type === 'actor') {
      for (const name of element.readsView) {
        connect(find('state', name).filter(i => i.element.tick <= element.tick).at(-1), item);
      }
      if (element.sendsCommand) {
        connect(item, find('command', element.sendsCommand).find(i => i.element.tick >= element.tick));
      }
    }
  }
  return connections;
}

/** Everything that led to an item, and everything it leads to, without the item itself */
export function buildPath(connections: Connection[], id: string): { before: Set<string>; after: Set<string> } {
  const follow = (start: 'from' | 'to', end: 'from' | 'to') => {
    const next = new Map<string, string[]>();
    for (const c of connections) next.set(c[start], [...(next.get(c[start]) ?? []), c[end]]);
    const found = new Set<string>();
    const open = [id];
    while (open.length > 0) {
      for (const other of next.get(open.pop()!) ?? []) {
        if (other === id || found.has(other)) continue;
        found.add(other);
        open.push(other);
      }
    }
    return found;
  };
  return { before: follow('to', 'from'), after: follow('from', 'to') };
}

/** What can be chosen in the filter */
export interface Part {
  kind: 'role' | 'actor' | 'system' | 'chapter';
  name: string;
}

export const partKey = ({ kind, name }: Part) => `${kind} ${name}`;

/** Chapters, roles and systems. Actors without a role stand for themselves */
export function findParts(items: TimelineItem[], chapters: ChapterPart[] = []): Part[] {
  const parts = new Map<string, Part>();
  for (const { chapter } of chapters) {
    if (chapter) parts.set(partKey({ kind: 'chapter', name: chapter.name }), { kind: 'chapter', name: chapter.name });
  }
  for (const { element } of items) {
    let part: Part | undefined;
    if (element.type === 'actor') {
      part = element.role ? { kind: 'role', name: element.role } : { kind: 'actor', name: element.name };
    } else if (element.type === 'event' && element.system) part = { kind: 'system', name: element.system };
    if (part) parts.set(partKey(part), part);
  }
  return [...parts.values()];
}

/**
 * The part that somebody has in the flow: what they see, what they do, and what comes of it. For a system: its events,
 * what leads to them, and the views that show them. If chapters are chosen too, only what of it is in them.
 */
export function filterItems(
  all: TimelineItem[],
  connections: Connection[],
  chosen: ReadonlySet<string>,
  chapters: ChapterPart[] = []
): TimelineItem[] {
  const isChapter = (key: string) => key.startsWith('chapter ');
  const inChapters = new Set(
    chapters.filter(({ chapter }) => chapter && chosen.has(`chapter ${chapter.name}`)).flatMap(part => part.items.map(i => i.id))
  );
  const items = inChapters.size > 0 ? all.filter(i => inChapters.has(i.id)) : all;
  if ([...chosen].every(isChapter)) return items;
  const shown = new Set<string>();
  const byId = new Map(items.map(i => [i.id, i]));
  for (const { id, element } of items) {
    const isChosen =
      element.type === 'actor'
        ? chosen.has(element.role ? `role ${element.role}` : `actor ${element.name}`)
        : element.type === 'event' && !!element.system && chosen.has(`system ${element.system}`);
    if (!isChosen) continue;
    shown.add(id);
    for (const { from, to } of connections) {
      if (to === id) shown.add(from);
      if (from !== id) continue;
      shown.add(to);
      // What comes of the command of an actor
      if (byId.get(to)?.element.type === 'command') {
        connections.filter(c => c.from === to).forEach(c => shown.add(c.to));
      }
    }
  }
  return items.filter(i => shown.has(i.id));
}

/**
 * One place alone, with what explains it:
 * - a view with every event that has made it what it is, and who sees it
 * - a command with who sends it, and what comes of it
 * - an event with the command it comes from, and the views that show it next
 * - an actor with what they see, what they do, and what comes of it
 * Or the whole way: everything that led here, and everything it leads to
 */
export function focusOn(
  id: string,
  isWholeWay: boolean,
  items: TimelineItem[],
  connections: Connection[]
): { items: TimelineItem[]; connections: Connection[] } | null {
  const center = items.find(i => i.id === id);
  if (!center) return null;
  const { element } = center;
  const into = (target: string) => connections.filter(c => c.to === target);
  const from = (source: string) => connections.filter(c => c.from === source);

  let shown: Connection[];
  if (isWholeWay) {
    const { before, after } = buildPath(connections, id);
    const isIn = (side: Set<string>) => (c: Connection) =>
      (c.from === id || side.has(c.from)) && (c.to === id || side.has(c.to));
    shown = connections.filter(c => isIn(before)(c) || isIn(after)(c));
  } else if (element.type === 'state') {
    // All of them since the beginning, not only those since the view was shown before
    const events = items.filter(
      ({ element: e }) => e.type === 'event' && e.tick < element.tick && element.sourcedFrom.includes(e.name)
    );
    shown = [...events.map((e): Connection => ({ from: e.id, to: id, type: 'event' })), ...from(id)];
  } else if (element.type === 'actor') {
    shown = [...into(id), ...from(id), ...from(id).flatMap(c => from(c.to))];
  } else if (element.type === 'event') {
    shown = [...into(id).flatMap(c => into(c.from)), ...into(id), ...from(id)];
  } else {
    shown = [...into(id), ...from(id)];
  }
  const ids = new Set([id, ...shown.flatMap(c => [c.from, c.to])]);
  return { items: items.filter(i => ids.has(i.id)), connections: shown };
}
