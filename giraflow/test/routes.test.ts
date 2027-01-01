import * as fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildConnections } from '../src/client/lib/models/connections.js';
import { buildColumns, buildTimelineViewModel, laneRow } from '../src/client/lib/models/timeline-model.js';
import { corridorOf, stackLanes } from '../src/client/lib/lanes.js';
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

const ROOM = { width: 3.1, gap: 1.6, spacing: 0.13, free: 0.45 };
const BETWEEN = 1.1;
const TIP = 0.26;

/** Places the cards of an example like the view does, and looks at every line */
function follow(file: string, heightOf: (tick: number) => number) {
  const { items, laneConfig } = buildTimelineViewModel(readModel(fs.readFileSync(folder + file, 'utf-8')).model);
  const rows = laneConfig.actorRoles.length + 1 + laneConfig.eventSystems.length;
  const highest = Array.from({ length: rows }, (_, row) =>
    Math.max(1.5, ...items.filter(i => laneRow(i, laneConfig) === row).map(i => heightOf(i.element.tick)))
  );
  const lanes = stackLanes(highest, BETWEEN);
  const cards = new Map(
    buildColumns(items).flatMap(({ start, items: column }) =>
      column.map(i => {
        const row = laneRow(i, laneConfig);
        const height = heightOf(i.element.tick);
        const x = (start + i.place) * (ROOM.width + ROOM.gap);
        return [i.id, { x, y: lanes[row].floor + height / 2, z: 0, row, height }] as const;
      })
    )
  );
  const connections = buildConnections(items);
  const ways = connections.map(c => {
    const [from, to] = [cards.get(c.from)!, cards.get(c.to)!];
    return { from, to, heights: { from: from.height, to: to.height } };
  });
  const border = ({ from, to }: (typeof ways)[number]) => corridorOf(lanes, from.row, to.row, BETWEEN);
  const problems: string[] = [];
  findRoutes(ways, way => border(way as (typeof ways)[number]), ROOM, TIP).forEach((route, i) => {
    const { from, to } = connections[i];
    route.forEach((bend, k) => {
      // No corner between two bends: the line leaves one in the direction in which it enters the next
      const next = route[k + 1];
      if (next && (Math.abs(bend[3].y - bend[2].y) > 1e-6 || Math.abs(next[1].y - next[0].y) > 1e-6)) problems.push('corner');
      for (let t = 0; t <= 1; t += 0.02) {
        const p = at(bend, t);
        for (const [id, card] of cards) {
          const isInside = Math.abs(p.x - card.x) < ROOM.width / 2 - 1e-6 && Math.abs(p.y - card.y) < card.height / 2 - 1e-6;
          if (isInside) problems.push(`${from} -> ${to} runs through ${id}`);
        }
      }
    });
  });
  return { problems: [...new Set(problems)], lines: ways.length };
}

describe.each(examples)('the lines of %s run around all cards', file => {
  it.each<[string, (tick: number) => number]>([
    ['if all have the same height', () => 1.5],
    ['if they have different heights', tick => 1.5 + ((tick * 7) % 11) * 0.3],
  ])('%s', (_, heightOf) => {
    const { problems, lines } = follow(file, heightOf);
    expect(problems).toEqual([]);
    expect(lines).toBeGreaterThan(2);
  });
});

it('from a button and to a screen, the line passes between the columns', () => {
  const column = (n: number, y: number) => ({ x: n * 4.7, y, z: 0 });
  const lane = 2.6;
  const border = ({ from, to }: { from: Point; to: Point }) => to.y + (Math.sign(from.y - to.y) * lane) / 2;
  // An actor in the second lane, with a screen above, and cards on all sides
  const cards = [0, 1, 2, 3, 4, 5].flatMap(n => [0, -lane, -2 * lane, -3 * lane].map(y => column(n, y)));
  const actor = column(2, -lane);
  const heights = { from: 1.5, to: 1.5 };
  const ways = [
    { from: column(1, -2 * lane), to: actor, end: { x: actor.x - 1.5, y: 4, z: 0 }, heights },
    { from: column(0, -2 * lane), to: actor, end: { x: actor.x - 1.5, y: 4, z: 0 }, heights },
    { from: actor, to: column(3, -2 * lane), start: { x: actor.x - 0.4, y: 3, z: 0 }, heights },
    { from: actor, to: column(5, -2 * lane), start: { x: actor.x + 0.4, y: 5, z: 0 }, heights },
  ];
  for (const route of findRoutes(ways, border, ROOM, TIP)) {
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
