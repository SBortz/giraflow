/**
 * Ways for the lines between cards, around all other cards
 *
 * There is always room between two columns and between two lanes. So a line swings into the space between the lanes right
 * next to its card, runs past everything there, and swings out again right before the card it leads to.
 */

export interface Point {
  x: number;
  y: number;
  z: number;
}

/** A cubic Bézier curve: beginning, two handles, end */
export type Bend = [Point, Point, Point, Point];

export interface Room {
  /** Of a card */
  width: number;
  height: number;
  /** Between two columns */
  gap: number;
  /** How far apart two lines are that run next to each other, if there are not too many */
  spacing: number;
  /** How far a line may be from the middle of its corridor without touching a card */
  free: number;
}

export interface Way {
  from: Point;
  to: Point;
  /** Above the card it comes from, for example a button on the screen of an actor */
  start?: Point;
  /** Above the card it leads to: the left edge of a screen */
  end?: Point;
}

/** An S that begins and ends in the direction of time */
function swing(a: Point, b: Point): Bend {
  const middle = (a.x + b.x) / 2;
  return [a, { ...a, x: middle }, { ...b, x: middle }, b];
}

const straight = (a: Point, b: Point): Bend => {
  const at = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
  return [a, at(1 / 3), at(2 / 3), b];
};

/**
 * @param ways Between the middles of cards, always from one level to another
 * @param corridor The height of the free space that a way uses
 * @param tip How long the arrow is, which stands between the line and the card
 */
export function findRoutes(ways: Way[], corridor: (way: Way) => number, room: Room, tip: number): Bend[][] {
  const tracks = assignTracks(ways, corridor);
  // Many lines have to stand closer
  const spacing = Math.min(room.spacing, room.free / Math.max(1, Math.ceil(Math.max(0, ...tracks) / 2)));
  return ways.map((way, i) => {
    const { from, to } = way;
    const side = Math.sign(to.y - from.y) || 1;
    if (to.x - from.x < room.width) {
      // In the same column: up or down
      const a = { ...from, y: from.y + (side * room.height) / 2 };
      const b = { ...to, y: to.y - side * (room.height / 2 + tip) };
      const middle = (a.y + b.y) / 2;
      return [[a, { ...a, y: middle }, { ...b, y: middle }, b]];
    }
    const a = { ...from, x: from.x + room.width / 2 };
    const b = { ...to, x: to.x - room.width / 2 - tip };
    const isNeighbour = b.x - a.x <= room.gap;
    if (isNeighbour && way.start) return fromAbove(way.start, a.x + room.gap / 2, b);
    if (isNeighbour && way.end) return toAbove(a, to.x - (room.width + room.gap) / 2, way.end);
    // Nothing is between neighbours
    if (isNeighbour) return [swing(a, b)];

    // 0, 1, -1, 2, -2 and so on, from the middle of the free space
    const track = Math.ceil(tracks[i] / 2) * (tracks[i] % 2 ? 1 : -1);
    const y = corridor(way) + track * spacing;
    const enter = { x: a.x + room.gap, y, z: to.z };
    const leave = { x: to.x - room.width / 2 - room.gap, y, z: to.z };
    if (way.start) {
      return [...fromAbove(way.start, a.x + room.gap / 2, enter), straight(enter, leave), swing(leave, b)];
    }
    if (way.end) {
      const past = leave.x > enter.x ? [straight(enter, leave)] : [];
      return [swing(a, enter), ...past, ...toAbove(past.length > 0 ? leave : enter, to.x - (room.width + room.gap) / 2, way.end)];
    }
    return [
      swing(a, enter),
      // With only one column between them, there may be nothing to run past
      ...(leave.x > enter.x ? [straight(enter, leave)] : []),
      swing(leave.x > enter.x ? leave : enter, b),
    ];
  });
}

/** To the front and to the right, down between two columns, and on to the right */
function fromAbove(start: Point, x: number, to: Point): Bend[] {
  const turn = Math.min(0.9, (start.y - to.y) / 3);
  const front = { ...start, z: start.z + 0.7 };
  const top = { x, y: start.y - turn, z: front.z };
  const bottom = { x, y: to.y + turn, z: to.z };
  const third = (top.y - bottom.y) / 3;
  return [
    [start, { ...front, x: start.x + (x - start.x) / 3 }, { ...front, x }, top],
    [top, { ...top, y: top.y - third }, { ...bottom, y: bottom.y + third }, bottom],
    [bottom, { ...to, x }, { ...to, x: (x + to.x) / 2 }, to],
  ];
}

/** On to the right, up between two columns, and to the right again */
function toAbove(from: Point, x: number, end: Point): Bend[] {
  const turn = Math.min(0.9, (end.y - from.y) / 3);
  const bottom = { x, y: from.y + turn, z: from.z };
  const top = { x, y: end.y - turn, z: end.z };
  return [
    [from, { ...from, x: (from.x + x) / 2 }, { ...from, x }, bottom],
    straight(bottom, top),
    [top, { ...end, x }, { ...end, x: (x + end.x) / 2 }, end],
  ];
}

/** Lines that run in the same space at the same time get different tracks, short ones in the middle */
function assignTracks(ways: Way[], corridor: (way: Way) => number): number[] {
  const tracks = ways.map(() => 0);
  const taken = new Map<number, { from: number; to: number; track: number }[]>();
  const order = ways.map((_, i) => i).sort((a, b) => length(ways[a]) - length(ways[b]));
  for (const i of order) {
    const { from, to } = ways[i];
    const space = corridor(ways[i]);
    const others = (taken.get(space) ?? []).filter(o => o.from < to.x && o.to > from.x);
    while (others.some(o => o.track === tracks[i])) tracks[i]++;
    const all = taken.get(space) ?? [];
    all.push({ from: from.x, to: to.x, track: tracks[i] });
    taken.set(space, all);
  }
  return tracks;
}

const length = ({ from, to }: Way) => to.x - from.x;

/** For SVG */
export const toSvgPath = (bends: Bend[]): string =>
  bends
    .map(([a, h1, h2, b], i) => `${i === 0 ? `M${a.x},${a.y} ` : ''}C${h1.x},${h1.y} ${h2.x},${h2.y} ${b.x},${b.y}`)
    .join(' ');
