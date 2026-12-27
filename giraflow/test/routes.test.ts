import * as fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildConnections } from '../src/client/lib/models/connections.js';
import { buildColumns, buildTimelineViewModel, laneRow } from '../src/client/lib/models/timeline-model.js';
import { type Bend, findRoutes, type Point } from '../src/client/lib/routes.js';
import { readModel } from '../src/shared/read-model.js';

const folder = '../example-giraflows/';
const examples = fs.readdirSync(folder).filter(f => f.endsWith('.json'));
const at = ([a, b, c, d]: Bend, t: number): Point => {
  const s = 1 - t;
  const mix = (k: 'x' | 'y' | 'z') =>
    s ** 3 * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t ** 3 * d[k];
  return { x: mix('x'), y: mix('y'), z: mix('z') };
};

interface Sizes {
  room: { width: number; height: number; gap: number; spacing: number; free: number };
  lane: number;
  tip: number;
}

/** Places the cards of an example like one of the views, and looks at every line */
function follow(file: string, { room, lane, tip }: Sizes) {
  const { items, laneConfig } = buildTimelineViewModel(readModel(fs.readFileSync(folder + file, 'utf-8')).model);
  const cards = new Map(
    buildColumns(items).flatMap(({ start, items: column }) =>
      column.map(i => {
        const x = (start + i.place) * (room.width + room.gap);
        return [i.id, { x, y: laneRow(i, laneConfig) * lane, z: 0 }] as const;
      })
    )
  );
  const border = ({ from, to }: { from: Point; to: Point }) => to.y + (Math.sign(from.y - to.y) * lane) / 2;
  const connections = buildConnections(items);
  const ways = connections.map(c => ({ from: cards.get(c.from)!, to: cards.get(c.to)! }));
  const problems: string[] = [];
  findRoutes(ways, border, room, tip).forEach((route, i) => {
    const { from, to } = connections[i];
    route.forEach((bend, k) => {
      // No corner between two bends: the line leaves one in the direction in which it enters the next
      const next = route[k + 1];
      if (next && (Math.abs(bend[3].y - bend[2].y) > 1e-6 || Math.abs(next[1].y - next[0].y) > 1e-6)) problems.push('corner');
      for (let t = 0; t <= 1; t += 0.02) {
        const p = at(bend, t);
        for (const [id, card] of cards) {
          const isInside = Math.abs(p.x - card.x) < room.width / 2 - 1e-6 && Math.abs(p.y - card.y) < room.height / 2 - 1e-6;
          if (isInside) problems.push(`${from} -> ${to} runs through ${id}`);
        }
      }
    });
  });
  return { problems: [...new Set(problems)], lines: ways.length };
}

describe.each(examples)('the lines of %s run around all cards', file => {
  it.each<[string, Sizes]>([
    ['in space', { room: { width: 3.1, height: 1.5, gap: 1.6, spacing: 0.13, free: 0.45 }, lane: 2.6, tip: 0.26 }],
    ['horizontally', { room: { width: 180, height: 84, gap: 44, spacing: 4, free: 8 }, lane: 104, tip: 9 }],
  ])('%s', (_, sizes) => {
    const { problems, lines } = follow(file, sizes);
    expect(problems).toEqual([]);
    expect(lines).toBeGreaterThan(2);
  });
});

it('from a button and to a screen, the line passes between the columns', () => {
  const room = { width: 3.1, height: 1.5, gap: 1.6, spacing: 0.13, free: 0.45 };
  const column = (n: number, y: number) => ({ x: n * 4.7, y, z: 0 });
  const lane = 2.6;
  const border = ({ from, to }: { from: Point; to: Point }) => to.y + (Math.sign(from.y - to.y) * lane) / 2;
  // An actor in the second lane, with a screen above, and cards on all sides
  const cards = [0, 1, 2, 3, 4, 5].flatMap(n => [0, -lane, -2 * lane, -3 * lane].map(y => column(n, y)));
  const actor = column(2, -lane);
  const ways = [
    { from: column(1, -2 * lane), to: actor, end: { x: actor.x - 1.5, y: 4, z: 0 } },
    { from: column(0, -2 * lane), to: actor, end: { x: actor.x - 1.5, y: 4, z: 0 } },
    { from: actor, to: column(3, -2 * lane), start: { x: actor.x - 0.4, y: 3, z: 0 } },
    { from: actor, to: column(5, -2 * lane), start: { x: actor.x + 0.4, y: 5, z: 0 } },
  ];
  for (const route of findRoutes(ways, border, room, 0.26)) {
    route.forEach((bend, i) => {
      if (i > 0) expect(bend[0]).toEqual(route[i - 1][3]);
      for (let t = 0; t <= 1; t += 0.01) {
        const p = at(bend, t);
        const hit = cards.find(c => Math.abs(p.x - c.x) < 1.55 - 1e-6 && Math.abs(p.y - c.y) < 0.75 - 1e-6);
        expect(hit).toBeUndefined();
      }
    });
  }
});
