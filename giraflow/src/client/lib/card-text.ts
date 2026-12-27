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
