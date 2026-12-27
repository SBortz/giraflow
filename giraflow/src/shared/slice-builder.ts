/**
 * Slice Builder
 *
 * Builds deduplicated view of states and commands with aggregated occurrences,
 * cross-references, and auto-generated + spec-defined scenarios.
 *
 * This module is used by both server (for auto-export) and client (for display).
 */

import type {
  GiraflowModel,
  StateView,
  Command,
  Event,
  Actor,
  Attachment,
  CommandScenario,
  StateViewScenario,
  EventReference,
  ScenarioStep,
  TimelineScenario,
  TimelineScenarioRow,
} from './types.js';
import { isState, isCommand, isEvent } from './types.js';

// ============================================================================
// Interfaces
// ============================================================================

export interface EventRef {
  name: string;
  ticks: number[];
  system?: string;
}

export interface StateOccurrence {
  tick: number;
  state: StateView;
}

export interface CommandOccurrence {
  tick: number;
  command: Command;
  producedEvents: Event[];
}

export interface Slice {
  name: string;
  type: 'state' | 'command';
  ticks: number[];
  example?: unknown;
  attachments: Attachment[];

  // For states: events this state is sourced from
  sourcedFrom: EventRef[];
  stateOccurrences: StateOccurrence[];

  // For commands: events this command produces
  produces: EventRef[];
  commandOccurrences: CommandOccurrence[];

  // Scenarios (auto-generated Timeline Scenario + spec scenarios)
  scenarios: (CommandScenario | StateViewScenario | TimelineScenario)[];
  specScenarioCount: number;
}

export interface SliceViewModel {
  slices: Slice[];
  actors: Actor[];
}

// ============================================================================
// Builder Function
// ============================================================================

function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const group = groups.get(key(item));
    if (group) group.push(item);
    else groups.set(key(item), [item]);
  }
  return groups;
}

const reference = ({ name, example }: Event): EventReference => ({
  event: name,
  ...(example !== undefined && { data: example }),
});

/**
 * What happened to a state between the places where the timeline shows it. An event with the same tick as the state
 * counts as after it.
 */
function stateScenario(slice: Slice, eventsByName: Map<string, Event[]>): StateViewScenario {
  const scenario: StateViewScenario = { name: 'Timeline Scenario', steps: [] };
  let before: StateOccurrence | undefined;
  for (const { tick, state } of slice.stateOccurrences) {
    const from = before?.tick ?? -Infinity;
    const given = [...new Set(state.sourcedFrom)]
      .flatMap(name => eventsByName.get(name) ?? [])
      .filter(e => e.tick >= from && e.tick < tick)
      .sort((a, b) => a.tick - b.tick)
      .map(reference);
    if (given.length > 0 || (before && !isSame(before.state.example, state.example))) {
      const step: ScenarioStep = { given: given.length === 1 ? given[0] : given, then: state.example };
      scenario.steps.push(step);
    } else if (!before && state.example !== undefined) {
      scenario.initialState = state.example;
    }
    before = { tick, state };
  }
  return scenario;
}

const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Everything that happened before the command, and what it led to each time */
function commandScenario(slice: Slice, events: Event[]): TimelineScenario {
  const rows: TimelineScenarioRow[] = [];
  const shown = new Set<Event>();
  let next = 0;
  for (const { tick, command, producedEvents } of slice.commandOccurrences) {
    for (; next < events.length && events[next].tick < tick; next++) {
      if (!shown.has(events[next])) rows.push({ type: 'events-only', events: [reference(events[next])] });
    }
    rows.push({
      type: 'command',
      command: {
        name: command.name,
        ...(command.example !== undefined && { data: command.example }),
      },
      producedEvents: producedEvents.map(reference),
    });
    producedEvents.forEach(e => shown.add(e));
  }
  return { name: 'Timeline Scenario', rows };
}

/**
 * Build the slice view model from a model as readModel() returns it, which is sorted by tick.
 *
 * This function:
 * 1. Deduplicates timeline elements by type:name
 * 2. Aggregates occurrences across ticks
 * 3. Cross-references (sourcedFrom for states, produces for commands)
 * 4. Synthesizes Timeline Scenarios from occurrences
 * 5. Attaches spec-defined scenarios
 */
export function buildSliceViewModel(model: GiraflowModel): SliceViewModel {
  const timeline = model.timeline;
  const events = timeline.filter(isEvent) as Event[];
  const actors = timeline.filter((el): el is Actor => el.type === 'actor');
  const elements = timeline.filter((el): el is StateView | Command => isState(el) || isCommand(el));
  const eventsByName = groupBy(events, e => e.name);
  const eventsByCommand = groupBy(events, e => e.producedBy ?? '');

  const seen = new Map<string, Slice>();
  // Temporary helper to collect source names before aggregating ticks
  const sliceSourceNames = new Map<string, Set<string>>();

  // First pass: collect all occurrences
  for (const el of elements) {
    const key = `${el.type}:${el.name}`;

    if (!seen.has(key)) {
      seen.set(key, {
        name: el.name,
        type: el.type as 'state' | 'command',
        ticks: [],
        sourcedFrom: [],
        produces: [],
        attachments: [],
        scenarios: [],
        specScenarioCount: 0,
        stateOccurrences: [],
        commandOccurrences: [],
      });
      sliceSourceNames.set(key, new Set());
    }

    const slice = seen.get(key)!;
    slice.ticks.push(el.tick);

    // Capture example if not yet set
    if (slice.example === undefined && el.example !== undefined) {
      slice.example = el.example;
    }

    if (isState(el)) {
      for (const s of el.sourcedFrom) {
        sliceSourceNames.get(key)!.add(s);
      }
    }

    if (el.attachments) {
      slice.attachments.push(...el.attachments);
    }

    // Collect state and command occurrences for later consolidation
    if (isState(el)) {
      slice.stateOccurrences.push({ tick: el.tick, state: el });
    } else if (isCommand(el)) {
      const producedEvents = eventsByCommand.get(`${el.name}-${el.tick}`) ?? [];
      slice.commandOccurrences.push({
        tick: el.tick,
        command: el,
        producedEvents,
      });
    }
  }

  // Second pass: populate cross-references
  for (const [key, slice] of seen) {
    if (slice.type === 'state') {
      const sourceNames = sliceSourceNames.get(key)!;
      for (const sourceName of sourceNames) {
        // Find all occurrences of this event
        const sourceEvents = eventsByName.get(sourceName) ?? [];
        slice.sourcedFrom.push({
          name: sourceName,
          ticks: sourceEvents.map((e) => e.tick),
          system: sourceEvents[0]?.system,
        });
      }
    } else if (slice.type === 'command') {
      // Aggregate produced events
      const producedMap = new Map<string, number[]>();
      for (const occ of slice.commandOccurrences) {
        for (const evt of occ.producedEvents) {
          if (!producedMap.has(evt.name)) {
            producedMap.set(evt.name, []);
          }
          producedMap.get(evt.name)!.push(evt.tick);
        }
      }
      slice.produces = Array.from(producedMap.entries()).map(([name, ticks]) => {
        const firstEvent = eventsByName.get(name)?.[0];
        return {
          name,
          ticks: ticks.sort((a, b) => a - b),
          system: firstEvent?.system,
        };
      });
    }
  }

  // Third pass: the scenario from the timeline first, then those from the specifications
  for (const slice of seen.values()) {
    const specScenarios = (model.specifications ?? [])
      .filter((s) => s.name === slice.name && s.type === slice.type)
      .flatMap((s): (CommandScenario | StateViewScenario)[] => s.scenarios);
    slice.specScenarioCount = specScenarios.length;
    slice.scenarios = [
      slice.type === 'state' ? stateScenario(slice, eventsByName) : commandScenario(slice, events),
      ...specScenarios,
    ];
  }

  return {
    slices: [...seen.values()],
    actors,
  };
}

// ============================================================================
// Export Function
// ============================================================================

/**
 * Export slices to JSON string.
 */
export function exportSlicesToJson(slices: Slice[]): string {
  return JSON.stringify(slices, null, 2);
}
