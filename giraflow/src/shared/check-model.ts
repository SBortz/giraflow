/**
 * Hints about a model that fits the schema, but cannot be right or complete
 *
 * A model is work in progress, so these are never errors. Each hint is meant to be worth reading: one for each missing
 * name, however often it is used.
 */

/** Something about one place in the file */
export interface Problem {
  /** Where in the JSON, for example ['timeline', 3, 'producedBy'] */
  path: (string | number)[];
  /** What it is about, in words */
  label: string;
  message: string;
}

interface Element {
  index: number;
  name: string;
  tick: number;
  data: Record<string, unknown>;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The nearest thing with a name around a path: "ShipOrder @40", or the path itself */
export function labelOf(json: unknown, path: (string | number)[]): string {
  let value = json;
  let label = '';
  for (const key of path) {
    value = (value as any)?.[key];
    if (isObject(value) && typeof value.name === 'string') {
      label = value.name + (typeof value.tick === 'number' ? ` @${value.tick}` : '');
    }
  }
  return label || path.join('.');
}

/** @param json The parsed file, not what readModel() makes of it, so that the places are right */
export function checkModel(json: unknown): Problem[] {
  if (!isObject(json) || !Array.isArray(json.timeline)) return [];
  const elements: Record<string, Element[]> = { event: [], state: [], actor: [], command: [] };
  json.timeline.forEach((data, index) => {
    if (!isObject(data) || typeof data.name !== 'string' || typeof data.tick !== 'number') return;
    elements[data.type as string]?.push({ index, name: data.name, tick: data.tick, data });
  });
  const { event: events, state: states, actor: actors, command: commands } = elements;

  const problems: Problem[] = [];
  const add = (path: Problem['path'], message: string) =>
    problems.push({ path, label: labelOf(json, path), message });

  // References to names that do not exist
  const names = (list: Element[]) => new Set(list.map(e => e.name));
  const commandKeys = new Map(commands.map(c => [`${c.name}-${c.tick}`, c]));
  const missing = new Map<string, { path: Problem['path']; message: string; count: number }>();
  const check = (what: string, known: ReadonlySet<string>, name: unknown, path: Problem['path']) => {
    if (typeof name !== 'string' || name === '' || known.has(name)) return;
    const key = `${what} ${name}`;
    const before = missing.get(key);
    if (before) {
      before.count++;
      return;
    }
    // With so many, something else is wrong, and looking for all of them would take long
    const similar = missing.size < 50 ? mostSimilar(name, known) : undefined;
    const message = `There is no ${what} "${name}" in the timeline.${similar ? ` Did you mean "${similar}"?` : ''}`;
    missing.set(key, { path, message, count: 1 });
  };
  const [eventNames, stateNames, commandNames] = [names(events), names(states), names(commands)];
  for (const { index, data } of states) {
    if (!Array.isArray(data.sourcedFrom)) continue;
    data.sourcedFrom.forEach((name, i) => check('event', eventNames, name, ['timeline', index, 'sourcedFrom', i]));
  }
  for (const { index, data } of actors) {
    const path = ['timeline', index, 'readsView'];
    if (Array.isArray(data.readsView)) {
      data.readsView.forEach((name, i) => check('view', stateNames, name, [...path, i]));
    } else check('view', stateNames, data.readsView, path);
    check('command', commandNames, data.sendsCommand, ['timeline', index, 'sendsCommand']);
  }
  const keys = new Set(commandKeys.keys());
  for (const { index, data } of events) {
    check('command', keys, data.producedBy, ['timeline', index, 'producedBy']);
  }
  if (Array.isArray(json.specifications)) {
    json.specifications.forEach((specification, i) => {
      if (!isObject(specification)) return;
      const [what, known] = specification.type === 'state' ? ['view', stateNames] as const : ['command', commandNames] as const;
      check(what, known, specification.name, ['specifications', i, 'name']);
      for (const { name, path } of eventsIn(specification.scenarios, ['specifications', i, 'scenarios'])) check('event', eventNames, name, path);
    });
  }
  for (const { path, message, count } of missing.values()) {
    add(path, count > 1 ? `${message} It is used ${count} times` : message);
  }

  // Twice at the same place: only one of them can be meant by a reference
  const seen = new Set<string>();
  for (const [type, list] of Object.entries(elements)) {
    for (const { index, name, tick } of list) {
      const key = `${type} ${name} ${tick}`;
      if (seen.has(key)) add(['timeline', index, 'tick'], `This ${type} is there twice at @${tick}`);
      seen.add(key);
    }
  }

  // Somebody reads a view that comes only later
  for (const { index, tick, data } of actors) {
    for (const name of new Set([data.readsView ?? []].flat())) {
      const places = states.filter(s => s.name === name).map(s => s.tick);
      if (places.length > 0 && Math.min(...places) > tick) {
        add(['timeline', index, 'readsView'], `${name} is only there from @${Math.min(...places)}, after it is read here`);
      }
    }
  }

  // An event before the command that leads to it
  for (const { index, tick, data } of events) {
    const command = commandKeys.get(data.producedBy as string);
    if (command && tick < command.tick) {
      add(['timeline', index, 'tick'], `This is before ${command.name} @${command.tick}, which leads to it`);
    }
  }

  // Chapters that say nothing
  const chapters = json.timeline
    .map((data, index) => ({ index, tick: isObject(data) && data.type === 'chapter' ? data.tick : null }))
    .filter((c): c is { index: number; tick: number } => typeof c.tick === 'number')
    .sort((a, b) => a.tick - b.tick);
  const ticks = [...events, ...states, ...actors, ...commands].map(e => e.tick);
  chapters.forEach(({ index, tick }, i) => {
    const end = chapters[i + 1]?.tick ?? Infinity;
    if (!ticks.some(t => t >= tick && t < end)) add(['timeline', index, 'tick'], 'Nothing happens in this chapter');
  });

  // Loose ends, once for each name
  const sent = new Set(actors.map(a => a.data.sendsCommand));
  const productive = new Set(events.map(e => commandKeys.get(e.data.producedBy as string)?.name));
  for (const { index, name } of firstOfEach(commands)) {
    if (!productive.has(name)) add(['timeline', index, 'name'], 'No event comes from this command');
    if (!sent.has(name)) add(['timeline', index, 'name'], 'Nobody sends this command');
  }
  const explained = names(events.filter(e => e.data.producedBy || e.data.system));
  for (const { index, name } of firstOfEach(events)) {
    if (!explained.has(name)) {
      add(
        ['timeline', index, 'name'],
        'Where does this event come from? "producedBy" names a command, "system" another system'
      );
    }
  }
  return problems;
}

/** The names of events in scenarios, wherever they are: "given", "events" or "produces" */
function eventsIn(value: unknown, path: Problem['path']): { name: unknown; path: Problem['path'] }[] {
  if (Array.isArray(value)) return value.flatMap((entry, i) => eventsIn(entry, [...path, i]));
  if (!isObject(value)) return [];
  if ('event' in value) return [{ name: value.event, path: [...path, 'event'] }];
  return ['steps', 'given', 'events', 'produces'].flatMap(key => eventsIn(value[key], [...path, key]));
}

function firstOfEach(elements: Element[]): Element[] {
  const first = new Map<string, Element>();
  for (const element of elements) if (!first.has(element.name)) first.set(element.name, element);
  return [...first.values()];
}

/** Undefined if nothing is similar enough to be meant */
function mostSimilar(name: string, known: ReadonlySet<string>): string | undefined {
  const wanted = name.toLowerCase();
  let best: string | undefined;
  let bestDistance = Math.max(1, Math.floor(name.length / 5)) + 1;
  for (const candidate of known) {
    // "ShipOrder" instead of "ShipOrder-40"
    const isWithoutTick = candidate.replace(/-\d+$/, '') === name;
    const distance = isWithoutTick ? 0 : editDistance(wanted, candidate.toLowerCase(), bestDistance);
    if (distance < bestDistance) [best, bestDistance] = [candidate, distance];
  }
  return best;
}

function editDistance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) >= limit) return limit;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    // It can only get more from here
    if (Math.min(...next) >= limit) return limit;
    row = next;
  }
  return row[b.length];
}
