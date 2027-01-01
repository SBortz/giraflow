/** Where the lanes of the timeline in space are. Each is as high as its highest card, and all cards stand on its floor */

export interface Lane {
  floor: number;
  /** The height of its highest card */
  cards: number;
}

/** @param cards The height of the highest card in each lane, from the highest lane to the lowest. The first is around 0 */
export function stackLanes(cards: number[], between: number): Lane[] {
  const lanes: Lane[] = [];
  for (const height of cards) {
    const above = lanes.at(-1);
    lanes.push({ cards: height, floor: above ? above.floor - between - height : -height / 2 });
  }
  return lanes;
}

/** Where a line runs past other cards: right above or below the lane that it leads to, on the side where it comes from */
export function corridorOf(lanes: Lane[], from: number, to: number, between: number): number {
  const { floor, cards } = lanes[to];
  return from < to ? floor + cards + between / 2 : floor - between / 2;
}
