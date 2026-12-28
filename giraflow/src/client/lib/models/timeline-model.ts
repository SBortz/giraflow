/**
 * Timeline View Model
 *
 * Supports multiple swimlanes for events (grouped by system) and actors (grouped by role).
 * Center lane for commands/states remains unchanged.
 *
 * Layout (dynamic lanes):
 * [System B][System A][Default] | [Commands/States] | [Default][Role A][Role B]
 *          ↑ alphabetical       ↑ inner/default      ↑ inner/default ↑ alphabetical
 *
 * Rules:
 * - Events: Named systems alphabetically sorted, outermost first. Default (no system) is innermost.
 * - Actors: Default (no role) is innermost. Named roles alphabetically sorted, outermost last.
 */

import type { Chapter, GiraflowModel, TimelineElement, Event, Actor } from '../types';
import { isEvent, isActor } from '../types';

export type TimelinePosition = 'left' | 'center' | 'right';

export interface LaneConfig {
  eventSystems: string[];  // Unique systems for events, sorted alphabetically reversed (+ empty string for default)
  actorRoles: string[];    // Unique roles for actors, sorted alphabetically (+ empty string for default)
  eventLaneCount: number;  // Number of event lanes
  actorLaneCount: number;  // Number of actor lanes
  totalLanes: number;      // Total number of lanes
  laneWidth: number;       // Width per lane in pixels
}

export interface TimelineItem {
  /** tick-70, and for more elements with the same tick tick-70-2, tick-70-3 */
  id: string;
  element: TimelineElement;
  position: TimelinePosition;
  laneIndex: number;       // Which lane (0-based from left within the position group)
}

/** A part of the timeline, with a heading unless it is before the first one */
export interface ChapterPart {
  id: string;
  /** Counted from 1 in the whole model, also if a filter leaves out others */
  number: number;
  chapter: Chapter | null;
  items: TimelineItem[];
}

export interface TimelineViewModel {
  items: TimelineItem[];
  /** The same items by chapter. Empty if there are no chapters, and without those that have nothing in them */
  chapters: ChapterPart[];
  count: number;
  laneConfig: LaneConfig;
}

/**
 * Build the lane configuration from the model.
 * Extracts unique systems from events and roles from actors.
 */
export function buildLaneConfig(model: Pick<GiraflowModel, 'timeline'> | null): LaneConfig {
  const laneWidth = 24;

  if (!model) {
    return {
      eventSystems: [''],
      actorRoles: [''],
      eventLaneCount: 1,
      actorLaneCount: 1,
      totalLanes: 3,
      laneWidth,
    };
  }

  // Extract unique systems from events
  const systemsSet = new Set<string>();
  let hasDefaultEventSystem = false;

  for (const el of model.timeline) {
    if (isEvent(el)) {
      const event = el as Event;
      if (event.system) {
        systemsSet.add(event.system);
      } else {
        hasDefaultEventSystem = true;
      }
    }
  }

  // Sort systems alphabetically, reversed (outermost first)
  const namedSystems = Array.from(systemsSet).sort().reverse();
  // Default (empty string) is innermost/rightmost of event lanes
  // Only include default lane if:
  // - There are elements without a system (hasDefaultEventSystem), OR
  // - There are no named systems at all (fallback to ensure at least one lane)
  const eventSystems = hasDefaultEventSystem
    ? [...namedSystems, '']
    : (namedSystems.length > 0 ? namedSystems : ['']);

  // Extract unique roles from actors
  const rolesSet = new Set<string>();
  let hasDefaultActorRole = false;

  for (const el of model.timeline) {
    if (isActor(el)) {
      const actor = el as Actor;
      if (actor.role) {
        rolesSet.add(actor.role);
      } else {
        hasDefaultActorRole = true;
      }
    }
  }

  // Sort roles alphabetically
  const namedRoles = Array.from(rolesSet).sort();
  // Default (empty string) is innermost/leftmost of actor lanes
  // Only include default lane if:
  // - There are elements without a role (hasDefaultActorRole), OR
  // - There are no named roles at all (fallback to ensure at least one lane)
  const actorRoles = hasDefaultActorRole
    ? ['', ...namedRoles]
    : (namedRoles.length > 0 ? namedRoles : ['']);

  const eventLaneCount = eventSystems.length;
  const actorLaneCount = actorRoles.length;
  const totalLanes = eventLaneCount + 1 + actorLaneCount; // +1 for center lane

  return {
    eventSystems,
    actorRoles,
    eventLaneCount,
    actorLaneCount,
    totalLanes,
    laneWidth,
  };
}

/**
 * Get the lane index for an element within its position group.
 */
export function getElementLaneIndex(element: TimelineElement, config: LaneConfig): number {
  if (isEvent(element)) {
    const event = element as Event;
    const system = event.system || '';
    const index = config.eventSystems.indexOf(system);
    return index >= 0 ? index : config.eventSystems.length - 1; // Default to innermost
  }

  if (isActor(element)) {
    const actor = element as Actor;
    const role = actor.role || '';
    const index = config.actorRoles.indexOf(role);
    return index >= 0 ? index : 0; // Default to innermost
  }

  // Commands and states are always in the center lane
  return 0;
}

/**
 * Get the visual position for a timeline element type.
 * - Events: left lane
 * - States/Commands: center lane
 * - Actors: right lane
 */
export function getElementPosition(type: string): TimelinePosition {
  if (type === 'event') return 'left';
  if (type === 'actor') return 'right';
  return 'center';
}

/**
 * Build the timeline view model from a model as readModel() returns it, which is sorted by tick.
 * Adds position and lane information.
 */
export function buildTimelineViewModel(model: GiraflowModel | null): TimelineViewModel {
  const laneConfig = buildLaneConfig(model);

  if (!model) {
    return { items: [], chapters: [], count: 0, laneConfig };
  }

  const perTick = new Map<number, number>();
  const items: TimelineItem[] = model.timeline.map((element) => {
    const nth = (perTick.get(element.tick) ?? 0) + 1;
    perTick.set(element.tick, nth);
    return {
      id: `tick-${element.tick}${nth > 1 ? `-${nth}` : ''}`,
      element,
      position: getElementPosition(element.type),
      laneIndex: getElementLaneIndex(element, laneConfig),
    };
  });

  return {
    items,
    chapters: splitIntoChapters(items, model.chapters ?? []),
    count: items.length,
    laneConfig,
  };
}

/** @param items and chapters Both sorted by tick */
function splitIntoChapters(items: TimelineItem[], chapters: Chapter[]): ChapterPart[] {
  if (chapters.length === 0) return [];
  const parts: ChapterPart[] = [null, ...chapters].map((chapter, i) => ({ id: `chapter-${i}`, number: i, chapter, items: [] }));
  for (const item of items) parts.findLast(({ chapter }) => !chapter || chapter.tick <= item.element.tick)!.items.push(item);
  return parts.filter(part => part.items.length > 0);
}

/** Some of the items, in only the lanes they need */
export function arrangeItems(items: TimelineItem[], chapters: Chapter[] = []): TimelineViewModel {
  const laneConfig = buildLaneConfig({ timeline: items.map((i) => i.element) });
  const arranged = items.map((i) => ({ ...i, laneIndex: getElementLaneIndex(i.element, laneConfig) }));
  return { items: arranged, chapters: splitIntoChapters(arranged, chapters), count: items.length, laneConfig };
}

/** Lanes from top to bottom: actors, commands and views, events */
export function laneRow({ position, laneIndex }: Pick<TimelineItem, 'position' | 'laneIndex'>, config: LaneConfig): number {
  const center = config.actorRoles.length;
  return position === 'right' ? laneIndex : position === 'center' ? center : center + 1 + laneIndex;
}

export interface TimelineColumn {
  tick: number;
  /** Counted in places, which are as wide as one card */
  start: number;
  width: number;
  /** With the place within the column. Not a whole number if the lane has fewer items than another one */
  items: (TimelineItem & { place: number })[];
}

/** Items with the same tick and in the same lane stand side by side, so a tick can be several places wide */
export function buildColumns(items: TimelineItem[]): TimelineColumn[] {
  const ticks = new Map<number, TimelineItem[]>();
  for (const item of items) {
    const column = ticks.get(item.element.tick);
    if (column) column.push(item);
    else ticks.set(item.element.tick, [item]);
  }
  let start = 0;
  return Array.from(ticks, ([tick, column]) => {
    const laneOf = (item: TimelineItem) => `${item.position}-${item.laneIndex}`;
    const perLane = new Map<string, number>();
    const placed = column.map((item) => {
      const place = perLane.get(laneOf(item)) ?? 0;
      perLane.set(laneOf(item), place + 1);
      return { item, place };
    });
    const width = Math.max(...perLane.values());
    const result = {
      tick,
      start,
      width,
      // Lanes with fewer items are centered
      items: placed.map(({ item, place }) => ({
        ...item,
        place: place + (width - perLane.get(laneOf(item))!) / 2,
      })),
    };
    start += width;
    return result;
  });
}

/** What a timeline is to show now */
export interface Wanted {
  /** The same as before means that it was done already */
  request: unknown;
  items: TimelineItem[];
  /** Somebody clicked on it, so its details are opened */
  isChosen: boolean;
}
