/** What somebody else, a person or an AI, has changed in the file */

import type { GiraflowModel, Specification, TimelineElement } from './types.js';

export interface Change {
  kind: 'new' | 'changed' | 'removed';
  /** In the new model, or in the old one if it is removed */
  element: TimelineElement;
  /** What is different, in words: "example", "scenarios" */
  what: string[];
}

const withoutTick = ({ tick: _, ...rest }: TimelineElement) => JSON.stringify(rest);

/** Something that only moved, because something was put in before it, is no change */
export function diffModels(before: GiraflowModel, after: GiraflowModel): Change[] {
  const changes = new Map<TimelineElement, Change>();
  const old = [...before.timeline];
  let open = [...after.timeline];

  /** Takes pairs out of both lists, in the order of time */
  const pair = (keyOf: (element: TimelineElement) => string, found?: (a: TimelineElement, b: TimelineElement) => void) => {
    const byKey = new Map<string, TimelineElement[]>();
    for (const element of old) {
      const key = keyOf(element);
      const same = byKey.get(key);
      if (same) same.push(element);
      else byKey.set(key, [element]);
    }
    const taken = new Set<TimelineElement>();
    open = open.filter(element => {
      const partner = byKey.get(keyOf(element))?.shift();
      if (!partner) return true;
      taken.add(partner);
      found?.(partner, element);
      return false;
    });
    old.splice(0, old.length, ...old.filter(element => !taken.has(element)));
  };
  const changed = (a: TimelineElement, b: TimelineElement) => {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    const what = [...keys].filter(
      key => key !== 'tick' && JSON.stringify(a[key as keyof typeof a]) !== JSON.stringify(b[key as keyof typeof b])
    );
    changes.set(b, { kind: 'changed', element: b, what });
  };

  pair(element => `${element.tick} ${withoutTick(element)}`);
  pair(withoutTick);
  pair(element => `${element.type} ${element.name} ${element.tick}`, changed);
  pair(element => `${element.type} ${element.name}`, changed);
  // A new name at the same place
  pair(element => `${element.type} ${element.tick}`, changed);
  for (const element of open) changes.set(element, { kind: 'new', element, what: [] });

  // New scenarios belong to a command or a view
  const scenariosOf = (model: GiraflowModel) => {
    const byName = new Map<string, Specification['scenarios'][]>();
    for (const { type, name, scenarios } of model.specifications ?? []) {
      byName.set(`${type} ${name}`, [...(byName.get(`${type} ${name}`) ?? []), scenarios]);
    }
    return byName;
  };
  const oldScenarios = scenariosOf(before);
  for (const [key, scenarios] of scenariosOf(after)) {
    if (JSON.stringify(scenarios) === JSON.stringify(oldScenarios.get(key))) continue;
    const element = after.timeline.find(e => `${e.type} ${e.name}` === key);
    if (!element) continue;
    const known = changes.get(element);
    if (known) known.what.push('scenarios');
    else changes.set(element, { kind: 'changed', element, what: ['scenarios'] });
  }

  return [
    ...after.timeline.flatMap(element => changes.get(element) ?? []),
    ...old.map((element): Change => ({ kind: 'removed', element, what: [] })),
  ];
}
