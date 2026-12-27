/** What fits on a card of the timeline */

import type { TimelineElement } from './types';

const MAX_VALUE_LENGTH = 15;

function formatValue(value: unknown): string {
  if (Array.isArray(value)) return `[${value.length}]`;
  if (typeof value === 'object' && value !== null) return '{...}';
  const text = String(value);
  return text.length > MAX_VALUE_LENGTH ? `${text.slice(0, MAX_VALUE_LENGTH)}…` : text;
}

export function getExampleFields(element: TimelineElement): string[] {
  const example = 'example' in element ? element.example : undefined;
  if (!example || typeof example !== 'object') return [];
  return Object.entries(example).map(([key, value]) => `${key}: ${formatValue(value)}`);
}

/** At most three lines */
export function getCardLines(element: TimelineElement): string[] {
  if (element.type === 'actor') {
    return [
      ...(element.readsView.length > 0 ? [`reads ${element.readsView.join(', ')}`] : []),
      ...(element.sendsCommand ? [`→ ${element.sendsCommand}`] : []),
    ];
  }
  const fields = getExampleFields(element);
  return fields.length > 3 ? [...fields.slice(0, 2), `+${fields.length - 2} more`] : fields;
}

/** For cards with more room: everything in the example, one line for each value */
export function getDetailLines(element: TimelineElement, count: number): string[] {
  if (element.type === 'actor') return getCardLines(element);
  if (!('example' in element) || element.example === undefined) return [];
  const lines: string[] = [];
  const add = (name: string, value: unknown, indent: string) => {
    if (typeof value !== 'object' || value === null) {
      lines.push(`${indent}${name}${value}`);
      return;
    }
    if (name) lines.push(`${indent}${name.trimEnd()}${Object.keys(value).length === 0 ? ' none' : ''}`);
    const inner = name ? `${indent}  ` : indent;
    if (Array.isArray(value)) {
      for (const entry of value) {
        const start = lines.length;
        add('', entry, `${inner}  `);
        if (lines.length > start) lines[start] = `${inner}- ${lines[start].trimStart()}`;
      }
    } else for (const [key, entry] of Object.entries(value)) add(`${key}: `, entry, inner);
  };
  add('', element.example, '');
  return lines.length > count ? [...lines.slice(0, count - 1), `+${lines.length - count + 1} more`] : lines;
}
