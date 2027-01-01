/**
 * What Giraflow has to say about a model, as a text next to it. So whoever writes the model without seeing Giraflow,
 * like an AI, gets to know what does not fit and what is still missing.
 */

import { checkCompleteness } from './check-completeness.js';
import { checkModel, type Problem } from './check-model.js';
import { checkWireframes } from './check-wireframes.js';

export const FEEDBACK_FILE = 'feedback.md';
/** From how many elements on a timeline should have chapters */
const LONG = 25;

const list = (problems: Problem[]) => problems.map(({ label, message }) => `- ${label && `${label}: `}${message}`).join('\n');

/** Where text stops being JSON. The browsers and Node tell it in different ways, and often not at all */
export function jsonErrorAt(raw: string): number {
  const token = /\s*(?:([{}[\]:,])|("(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[\da-f]{4}))*")|(-?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?|true|false|null)(?![\w.]))/iy;
  /** Opened and not closed yet */
  const open: string[] = [];
  let expected = 'value';
  let position = 0;
  for (;;) {
    token.lastIndex = position;
    const match = token.exec(raw);
    const start = position + raw.slice(position).search(/\S|$/);
    if (!match) return start;
    const [, sign, text] = match;
    const isObject = open.at(-1) === '{';
    const isValue = expected.startsWith('value');
    if (expected === 'end') return start;
    if (isValue && (sign === '{' || sign === '[')) {
      open.push(sign);
      expected = sign === '{' ? 'name or }' : 'value or ]';
    } else if (isValue && !sign) expected = open.length > 0 ? 'more' : 'end';
    else if (expected.startsWith('name') && text) expected = ':';
    else if (expected === ':' && sign === ':') expected = 'value';
    else if (expected === 'more' && sign === ',') expected = isObject ? 'name' : 'value';
    else if ((expected === 'more' || expected.endsWith(sign ?? '-')) && sign === (isObject ? '}' : ']')) {
      open.pop();
      expected = open.length > 0 ? 'more' : 'end';
    } else return start;
    position = token.lastIndex;
  }
}

function placeOf(raw: string): string {
  const lines = raw.slice(0, jsonErrorAt(raw)).split('\n');
  return `line ${lines.length}, column ${lines.at(-1)!.length + 1}`;
}

/** @param wireframes See checkWireframes() */
export function feedbackFor(
  fileName: string,
  raw: string,
  checkSchema: (json: unknown) => Problem[],
  wireframes: ReadonlyMap<string, string | null>
): string {
  const parts = [`# Feedback of Giraflow about ${fileName}`, 'Giraflow writes this after every change. Read it after each step. Changes in here are lost.'];
  let json: any;
  try {
    json = JSON.parse(raw);
  } catch (error) {
    const message = error instanceof Error ? error.message.split('\n')[0] : String(error);
    parts.push(`## Errors\n\n- This is no JSON from ${placeOf(raw)} on: ${message}\n\nGiraflow still shows the last state without an error.`);
    return `${parts.join('\n\n')}\n`;
  }
  const everything: any[] = Array.isArray(json?.timeline) ? json.timeline : [];
  const timeline = everything.filter(e => e?.type !== 'chapter');
  const last = Math.max(...timeline.map(e => Number(e?.tick)).filter(Number.isFinite));
  parts.push(`Checked: ${timeline.length} elements${Number.isFinite(last) ? `, the last one @${last}` : ''}`);

  const errors = checkSchema(json);
  if (errors.length > 0) parts.push(`## Errors\n\nThis does not fit the format:\n\n${list(errors)}`);
  const hints = [...checkModel(json), ...checkWireframes(json, wireframes)];
  if (hints.length > 0) parts.push(`## Hints\n\nThis fits the format, but is probably not what is meant:\n\n${list(hints)}`);
  const questions = checkCompleteness(json, wireframes);
  if (questions.length > 0) {
    parts.push(`## Information Completeness Check\n\nQuestions, not mistakes. Something is missing in the model, or it is calculated. Then a scenario that shows it is the answer, or a \`note\` that names the field:\n\n${list(questions)}`);
  }
  const open = openPoints(json, timeline);
  if (timeline.length >= LONG && timeline.length === everything.length) {
    open.push(`${timeline.length} elements without a chapter. Some would help to find one's way: { "type": "chapter", "name": "...", "tick": 35 }`);
  }
  if (open.length > 0) parts.push(`## Still open\n\nNot wrong, only not there yet:\n\n${open.map(point => `- ${point}`).join('\n')}`);
  if (errors.length + hints.length + questions.length + open.length === 0) parts.push('Nothing to say. Everything fits together.');
  return `${parts.join('\n\n')}\n`;
}

/** Nothing, or only fields without a value */
function isEmpty(value: unknown): boolean {
  if (typeof value === 'object' && value !== null) return Object.values(value).every(isEmpty);
  return !value;
}

/** What a complete model has. One line for each kind, however much is missing */
function openPoints(json: any, timeline: any[]): string[] {
  const named = timeline.filter(e => typeof e?.name === 'string');
  const points: string[] = [];
  const add = (what: string, names: string[]) => {
    const missing = [...new Set(names)];
    if (missing.length > 0) points.push(`${what}: ${missing.slice(0, 12).join(', ')}${missing.length > 12 ? ` and ${missing.length - 12} more` : ''}`);
  };
  const places = (elements: any[]) => elements.map(e => `${e.name} @${e.tick}`);
  add('No wireframe (a system needs none)', places(named.filter(e => e.type === 'actor' && !e.wireframes?.length)));
  add('No example values', places(named.filter(e => e.type !== 'actor' && (e.example === undefined || e.example === null))));
  const ticksOf = (name: string) => named.filter(e => e.type === 'event' && e.name === name).map(e => e.tick);
  add(
    'Shows something before anything has happened. Where does it come from?',
    places(
      named.filter(e => {
        if (e.type !== 'state' || !Array.isArray(e.sourcedFrom) || isEmpty(e.example)) return false;
        const ticks = e.sourcedFrom.flatMap(ticksOf);
        return ticks.length > 0 && Math.min(...ticks) > e.tick;
      })
    )
  );
  const specified = new Set(
    (Array.isArray(json.specifications) ? json.specifications : []).filter((s: any) => s?.scenarios?.length > 0).map((s: any) => `${s.type} ${s.name}`)
  );
  const without = (type: string) => named.filter(e => e.type === type && !specified.has(`${type} ${e.name}`)).map(e => e.name);
  add('Commands without a scenario', without('command'));
  add('Views without a scenario', without('state'));
  return points;
}
