/**
 * Hints about the wireframes of a model: whether they are there, and whether they fit the views and commands
 *
 * They see the same as wireframe-page.js, which fills the wireframes in the browser. But this works on the text, so it
 * also works in the terminal, and somebody who only writes the files, like an AI, gets to know what is wrong.
 */

import type { Problem } from './check-model.js';

interface Element {
  type: string;
  name: string;
  tick: number;
  example?: unknown;
  readsView?: string | string[];
  sendsCommand?: string;
  wireframes?: string[];
}

const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '));
/** What nobody has to look into, and tags with their attributes */
const TAGS = /<!--[\s\S]*?-->|<(script|style)\b((?:"[^"]*"|'[^']*'|[^'">])*)>[\s\S]*?<\/\1\s*>|<(\/?)([a-z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
const UNKNOWN = Symbol('of an empty list');

export const isHtml = (name: string) => /\.html?$/i.test(name);

/**
 * What somebody can enter on a page: the paths of data-input.
 * Null if the page is not connected with the model, or only in parts. Then nobody can tell
 */
export function inputsOf(html: string): string[] | null {
  const fields = html.match(/<(?:input|textarea|select|wired-input|wired-textarea|wired-combo)\b[^>]*>/gi) ?? [];
  if (!/\sdata-(?:input|command)\s*=/i.test(html) || fields.some(tag => !/\sdata-(?:input|show)\s*=/i.test(tag))) return null;
  return [...html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/\sdata-input\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)].map(([, a, b, c]) => a ?? b ?? c);
}

function elementsOf(json: unknown): Element[] {
  const { timeline } = (json ?? {}) as { timeline?: unknown };
  return Array.isArray(timeline)
    ? timeline.map(e => (typeof e?.name === 'string' && typeof e.tick === 'number' ? e : { type: '', name: '', tick: NaN }))
    : [];
}

const wireframesOf = ({ type, wireframes }: Element) =>
  type === 'actor' && Array.isArray(wireframes) ? wireframes.filter(name => typeof name === 'string') : [];

/** Names of the files that the model wants to show */
export const wireframeNames = (json: unknown): string[] => [...new Set(elementsOf(json).flatMap(wireframesOf))];

/** @param files The text of each wireframe, or null if there is no such file. Pictures only have to be there */
export function checkWireframes(json: unknown, files: ReadonlyMap<string, string | null>): Problem[] {
  const elements = elementsOf(json);
  const commandNames = new Set(elements.filter(e => e.type === 'command').map(e => e.name));
  const problems = new Map<string, Problem>();
  elements.forEach((actor, index) => {
    wireframesOf(actor).forEach((name, i) => {
      const text = files.get(name);
      if (text === undefined) return;
      const add = (message: string) => {
        // The same page at several places has the same mistake only once
        const key = `${name} ${message}`;
        if (problems.has(key)) return;
        problems.set(key, { path: ['timeline', index, 'wireframes', i], label: `${actor.name} @${actor.tick}, ${name}`, message });
      };
      if (text === null) add('There is no such file');
      else if (isHtml(name)) checkPage(text, actor, elements, commandNames, add);
    });
  });
  return [...problems.values()];
}

function checkPage(html: string, actor: Element, elements: Element[], commandNames: ReadonlySet<string>, add: (message: string) => void): void {
  const placesOf = (type: string, name: string) => elements.filter(e => e.type === type && e.name === name).sort((a, b) => a.tick - b.tick);
  const viewNames = [actor.readsView ?? []].flat();
  const views = viewNames.flatMap(name => placesOf('state', name).filter(e => e.tick <= actor.tick).at(-1) ?? []);
  const scopes = views.map(view => view.example).filter(example => example !== undefined);
  const said = viewNames.length > 0 ? viewNames.join(' or ') : 'a view, because the actor reads none';

  const shown = new Set<string>();
  const sent = new Set<string>();
  const entered: string[] = [];
  const stack: { tag: string; scopes: unknown[] }[] = [{ tag: '', scopes }];
  for (const [, , , closing, tagName, attributes] of html.matchAll(TAGS)) {
    if (!tagName) continue;
    const tag = tagName.toLowerCase();
    if (closing) {
      const opened = stack.map(entry => entry.tag).lastIndexOf(tag);
      if (opened > 0) stack.length = opened;
      continue;
    }
    const read = (name: string) => attributes.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i'))?.slice(1).find(v => v !== undefined);
    let inside = stack.at(-1)!.scopes;

    const each = read('data-each');
    if (each !== undefined) {
      const list = find(each, inside);
      if (list === undefined) shown.add(each);
      inside = [list === UNKNOWN || list === undefined ? UNKNOWN : anyEntry(list), ...inside];
    }
    const show = read('data-show');
    if (show !== undefined && find(show, inside) === undefined) shown.add(show);
    const input = read('data-input');
    if (input !== undefined) entered.push(input);
    const command = read('data-command');
    if (command) sent.add(command);

    if (!VOID.has(tag) && !attributes.endsWith('/')) stack.push({ tag, scopes: inside });
  }

  for (const path of shown) add(`"${path}" is not in the example of ${said}. It gets a red dashed frame`);
  for (const name of sent) if (!commandNames.has(name)) add(`data-command="${name}": there is no such command in the timeline`);
  if (actor.sendsCommand && !sent.has(actor.sendsCommand)) {
    add(`Nothing on this page sends ${actor.sendsCommand}. The button needs data-command="${actor.sendsCommand}"`);
  }
  const examples = [actor.sendsCommand ?? [], ...sent].flat().flatMap(name => placesOf('command', name)).map(c => c.example);
  for (const path of new Set(entered)) {
    if (examples.length > 0 && examples.every(example => find(path, [example]) === undefined)) {
      add(`data-input="${path}" is not in the example of ${actor.sendsCommand ?? [...sent].join(' or ')}`);
    }
  }
  if (!/<meta[^>]*name=["']viewport["'][^>]*\bwidth=\d+/i.test(html)) {
    add('It does not say what it is made for: <meta name="viewport" content="width=390"> for a phone, 768 for a tablet, 1280 for a desktop');
  }
  const elsewhere = html.match(/<(?:script|link|img|iframe|video|audio|source)\b[^>]*\b(?:src|href)=["'](https?:\/\/[^"'/]+)/i)?.[1];
  if (elsewhere) add(`It loads something from ${elsewhere}. Giraflow refuses that: nothing in a wireframe goes to or comes from elsewhere`);
  const scripts = [...html.matchAll(/<script\b([^>]*)>/gi)].filter(([, attributes]) => !/\bsrc=["']\/lib\/wired-elements\.js["']/i.test(attributes));
  if (scripts.length > 0 || /<[a-z][^>]*\son[a-z]+\s*=/i.test(html)) {
    add('It has a script of its own. Scripts do not run in a wireframe, use data-show, data-each and CSS instead');
  }
}

function find(path: string, scopes: unknown[]): unknown {
  for (const scope of scopes) {
    if (scope === UNKNOWN) return UNKNOWN;
    const value = path === '.' ? scope : path.split('.').reduce((v: any, key) => v?.[key], scope);
    if (value !== undefined) return value;
  }
  return undefined;
}

/** Something that has what any of the entries has */
function anyEntry(list: unknown): unknown {
  const entries = Array.isArray(list) ? list : Object.entries(list ?? {}).map(([key, value]) => ({ key, value }));
  if (entries.length === 0) return UNKNOWN;
  return entries.every(entry => typeof entry === 'object' && entry !== null && !Array.isArray(entry)) ? Object.assign({}, ...entries) : entries[0];
}
