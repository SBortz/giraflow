import * as fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildConnections } from '../src/client/lib/models/connections.js';
import { buildColumns, buildTimelineViewModel } from '../src/client/lib/models/timeline-model.js';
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

/** Places the cards of an example like one of the views, and looks at every line */
function touched(file: string, room: { width: number; height: number; gap: number; spacing: number; free: number }, tip: number,
  yOf: (position: string, lane: number, lanes: { actors: number }) => number,
  corridor: (way: { from: Point; to: Point }) => number) {
  const { items, laneConfig } = buildTimelineViewModel(readModel(fs.readFileSync(folder + file, 'utf-8')).model);
  const cards = new Map(
    buildColumns(items).flatMap(({ start, items: column }) =>
      column.map(i => [i.id, {
        x: (start + i.place) * (room.width + room.gap),
        y: yOf(i.position, i.laneIndex, { actors: laneConfig.actorRoles.length }),
        z: 0,
      }] as const)
    )
  );
  const connections = buildConnections(items);
  const ways = connections.map(c => ({ from: cards.get(c.from)!, to: cards.get(c.to)! }));
  const problems: string[] = [];
  findRoutes(ways, corridor, room, tip).forEach((route, i) => {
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

describe.each(examples)('the lines of %s', file => {
  // In one plane, which is harder than in space
  it('run around all cards in space', () => {
    const level = { right: 3.1, center: 0, left: -3.1 } as Record<string, number>;
    const room = { width: 3.1, height: 1.5, gap: 1.6, spacing: 0.13, free: 0.7 };
    const { problems, lines } = touched(file, room, 0.26, p => level[p], ({ from, to }) => (from.y + to.y) / 2);
    expect(problems).toEqual([]);
    expect(lines).toBeGreaterThan(2);
  });

  it('run around all cards in the horizontal timeline', () => {
    const room = { width: 180, height: 84, gap: 44, spacing: 4, free: 8 };
    const yOf = (position: string, lane: number, { actors }: { actors: number }) =>
      104 * (position === 'right' ? lane : position === 'center' ? actors : actors + 1 + lane);
    const border = ({ from, to }: { from: Point; to: Point }) => to.y + Math.sign(from.y - to.y) * 52;
    expect(touched(file, room, 9, yOf, border).problems).toEqual([]);
  });
});
