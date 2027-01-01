/** What is written on a card of the timeline, in letters that are all equally wide */

import type { TimelineElement } from './types';

/** What a part of a line is, so that a name, a text and a number can be told apart */
export type Kind = 'key' | 'string' | 'number' | 'boolean' | 'muted' | 'state' | 'command';
export interface Span {
  /** How many letters from the left */
  at: number;
  text: string;
  kind: Kind;
}
export type CardLine = Span[];

/** To underline the name of a card, and not one of its fields */
export const NAME = '';
/** How many letters can stand next to each other on a card */
const WIDTHS = [30, 38, 46];
/** With less room beside its name, a value goes below */
const MIN_VALUE = 12;

/** Breaks only between words, also between those in CamelCase, snake_case and kebab-case */
export function wrapName(name: string, fits: (part: string) => boolean): string[] {
  const words = name.split(/(?<=[\p{Ll}\d])(?=\p{Lu})|(?<=\p{Lu})(?=\p{Lu}\p{Ll})|(?<=[\s_.-])/u);
  const lines = [''];
  for (const word of words) {
    const longer = lines.at(-1)! + word;
    if (lines.at(-1) === '' || fits(longer.trimEnd())) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines.map(line => line.trimEnd());
}

/** Everything that is in the example. Names stand on the left, values in a column beside them */
export function getCardLines(element: TimelineElement, letters: number): CardLine[] {
  if (element.type === 'actor') {
    const named = (key: string, names: string[], kind: Kind) =>
      names.flatMap((name, i) => place(i === 0 ? key : '', wrap(name, letters - 7), 0, 7, kind));
    return [
      ...named('reads', element.readsView, 'state'),
      ...named('sends', element.sendsCommand ? [element.sendsCommand] : [], 'command'),
    ];
  }
  if (!('example' in element) || element.example === undefined) return [];
  return linesOf(element.example, 0, letters);
}

/** For where there is less room */
export function cutLines(lines: CardLine[], count: number): CardLine[] {
  if (lines.length <= count) return lines;
  return [...lines.slice(0, count - 1), [{ at: 0, text: `+${lines.length - count + 1} more`, kind: 'muted' }]];
}

function linesOf(value: unknown, indent: number, letters: number): CardLine[] {
  if (Array.isArray(value)) {
    return value.flatMap(entry => {
      const [first = [], ...rest] = linesOf(entry, indent + 2, letters);
      return [[{ at: indent, text: '–', kind: 'muted' } as Span, ...first], ...rest];
    });
  }
  if (typeof value === 'object' && value !== null) return fieldsOf(Object.entries(value), indent, letters);
  const { text, kind } = show(value);
  return place('', wrap(text, letters - indent), indent, indent, kind);
}

function fieldsOf(fields: [string, unknown][], indent: number, letters: number): CardLine[] {
  const most = letters - MIN_VALUE - indent - 2;
  const widest = Math.max(0, ...fields.map(([key]) => key.length).filter(length => length <= most));
  const column = indent + widest + 2;
  return fields.flatMap(([key, value]) => {
    const isTooLong = key.length > most;
    const beside = (text: string, kind: Kind) =>
      // A long name does not push the values of all others to the right
      isTooLong && indent + key.length + 2 + text.length <= letters
        ? place(key, [text], indent, indent + key.length + 2, kind)
        : isTooLong
          ? [[{ at: indent, text: key, kind: 'key' } as Span], ...place('', wrap(text, letters - indent - 2), indent, indent + 2, kind)]
          : place(key, wrap(text, letters - column), indent, column, kind);
    if (typeof value !== 'object' || value === null) {
      const { text, kind } = show(value);
      return beside(text, kind);
    }
    const count = Object.keys(value).length;
    if (count === 0) return beside('empty', 'muted');
    const inside = linesOf(value, indent + 2, letters);
    if (Array.isArray(value)) return [...beside(count === 1 ? '1 entry' : `${count} entries`, 'muted'), ...inside];
    return [[{ at: indent, text: key, kind: 'key' }], ...inside];
  });
}

function show(value: unknown): { text: string; kind: Kind } {
  if (typeof value === 'string') return { text: `"${value}"`, kind: 'string' };
  if (typeof value === 'number') return { text: String(value), kind: 'number' };
  if (typeof value === 'boolean') return { text: String(value), kind: 'boolean' };
  return { text: String(value), kind: 'muted' };
}

function place(key: string, parts: string[], indent: number, column: number, kind: Kind): CardLine[] {
  return parts.map((text, i) => [
    ...(key && i === 0 ? [{ at: indent, text: key, kind: 'key' } as Span] : []),
    { at: column, text, kind },
  ]);
}

/** Breaks between words. Only what is too long for a line is broken inside, so nothing gets lost */
function wrap(text: string, letters: number): string[] {
  const width = Math.max(4, letters);
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + 1 + word.length <= width) lines[lines.length - 1] = `${last} ${word}`;
    else if (word.length <= width) lines.push(word);
    else lines.push(...wrapName(word, part => part.length <= width).flatMap(part => part.match(new RegExp(`.{1,${width}}`, 'gu')) ?? []));
  }
  return lines;
}

/** So wide that nearly every card has room for its values beside their names, but not wider for a single long text */
export function lettersFor(elements: TimelineElement[]): number {
  const widths = elements
    .filter(element => element.type !== 'actor')
    .map(element => Math.max(0, ...getCardLines(element, 1000).map(line => line.at(-1)!.at + line.at(-1)!.text.length)))
    .sort((a, b) => a - b);
  const needed = widths[Math.floor((widths.length - 1) * 0.9)] ?? 0;
  // Only few steps, so that the timeline does not move with every change
  return WIDTHS.find(width => width >= needed) ?? WIDTHS.at(-1)!;
}
