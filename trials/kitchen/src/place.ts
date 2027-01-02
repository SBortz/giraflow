/**
 * A small burger restaurant: the kitchen at the back, one long counter, and tables in front of it.
 * A patty goes from the fridge over the grill to the assembly, becomes a burger there, and is brought to the table on a tray.
 */
import { Group } from 'three';
import { ball, box, definePlace, disc, sign, turned, until, wait, type Actor, type Point, type Spot } from './kit';
import { cook, layers, patty, plate, tray } from './things';

/** Everything on the counter stands at its height */
const counter = new Group(), warm = new Group(), served = new Group();
counter.position.y = 0.95; warm.position.set(-1.2, 0, -1.02); counter.add(warm);
const BOARD: Point = [-0.5, 0.025, -1.1], READY: Point = [1.3, 0, -0.85], LANE = 0.1, TABLE: Spot = [0.2, 1.7], CHAIR: Spot = [-0.49, 1.49];
const grilling: ReturnType<typeof patty>[] = [];
let burger: Group | undefined, order: Group | undefined;

const grillHome: Spot = [-2.9, -1.8], assemblyHome: Spot = [-0.5, -1.8];
const before = async (me: Actor, at: Spot, angle = 0) => { await me.go(at); await me.face(angle); };

export default definePlace({
  width: 7.8, depth: 6.3,
  furnish(scene) {
    // Along the back wall: fridge, worktop with an oven, shelf, menu
    scene.add(box(1, 1.95, 0.62, '#dfe5e8', [-3.25, 0, -3.04], 0.3), box(0.04, 0.5, 0.05, '#8d979c', [-2.87, 1.05, -2.7], 0.6), box(0.98, 0.015, 0.02, '#9aa5aa', [-3.25, 0.85, -2.725]));
    scene.add(box(5.1, 0.88, 0.58, '#7d5135', [-0.1, 0, -3.06]), box(5.2, 0.05, 0.62, '#f4ead9', [-0.1, 0.88, -3.05]), box(0.7, 0.5, 0.03, '#2e2a2a', [-0.7, 0.2, -2.76]), box(0.95, 0.05, 0.28, '#a8703f', [-0.8, 1.7, -3.22]));
    for (const [i, color] of ['#d8402f', '#e9b93a', '#7cb83f'].entries()) scene.add(disc(0.09, 0.2, color, [-1.1 + i * 0.3, 1.75, -3.2]), disc(0.07, 0.03, '#8a5a34', [-1.1 + i * 0.3, 1.95, -3.2]));
    for (const x of [1.3, 1.6, 2.1]) for (let i = 0; i < 4; i++) { const dish = plate(); dish.position.set(x, 0.93 + i * 0.03, -3.05); scene.add(dish); }
    const menu = sign('BURGERS\n1 · 2 · 3', 1, 0.5, '#fff3d6', '#34413a'); menu.position.set(1.7, 2.1, -3.33); scene.add(menu, box(1.08, 0.58, 0.03, '#a8703f', [1.7, 1.81, -3.37]));
    for (const x of [-1.9, 0.35]) scene.add(box(0.12, 0.12, 0.45, '#20242c', [x, 1.94, -3.15]));
    // The counter, with the grill, the warm plate, the board and what goes onto a burger
    for (const [name, from, to, color] of [['GRILL', -3.7, -1.6, '#8f3a2b'], ['ASSEMBLY', -1.6, 0.55, '#b9662f'], ['COUNTER', 0.55, 2.4, '#8f3a2b']] as const) { const plaque = sign(name, 1.3, 0.3, '#fff3d6'); plaque.position.set((from + to) / 2, 0.5, -0.544); scene.add(box(to - from - 0.01, 0.89, 0.84, color, [(from + to) / 2, 0, -0.98]), plaque); }
    scene.add(box(6.2, 0.06, 0.92, '#e8cfa6', [-0.65, 0.89, -0.98]), counter);
    counter.add(box(1.2, 0.05, 0.74, '#4a4d52', [-2.9, 0, -0.98], 0.5), box(1.1, 0.012, 0.64, '#26282b', [-2.9, 0.05, -0.98], 0.3), box(0.42, 0.025, 0.34, '#a8703f', [BOARD[0], 0, BOARD[2]]));
    warm.add(box(0.52, 0.035, 0.4, '#c9ced1', [0, 0, 0], 0.5));
    for (const [x, color] of [[-0.95, '#e0a04f'], [-0.52, '#ffc530'], [-0.27, '#7cb83f'], [-0.02, '#d8402f']] as const) { counter.add(box(0.23, 0.07, 0.24, '#f7f4ee', [x, 0, -0.74])); for (let i = 0; i < 4; i++) { const some = ball(0.055, color, [x + (i % 2 - 0.5) * 0.09, 0.07, -0.74 + ((i >> 1) - 0.5) * 0.09]); some.scale.y = 0.6; counter.add(some); } }
    // What the screen of the counter stands on, the tables, and plants in front
    scene.add(box(0.09, 1.3, 0.09, '#20242c', [3.05, 0, -0.79]), box(0.5, 0.04, 0.4, '#20242c', [3.05, 0, -0.79]));
    for (const [i, x] of [-2, 0.2, 2.4].entries()) {
      const number = sign(String(i + 1), 0.13, 0.13, '#b5402a', '#fffdf6'); number.position.set(x + 0.3, 0.78, 2); number.rotation.x = -0.25;
      scene.add(disc(0.55, 0.045, '#e8cfa6', [x, 0.635, 1.7]), turned([[0, 0], [0.2, 0], [0.18, 0.03], [0.045, 0.06], [0.04, 0.64], [0, 0.64]], '#6b4a33', [x, 0, 1.7]), number, disc(0.19, 0.06, '#b5402a', [x - 0.69, 0.37, 1.49]), turned([[0, 0], [0.16, 0], [0.15, 0.03], [0.035, 0.05], [0.035, 0.38], [0, 0.38]], '#6b4a33', [x - 0.69, 0, 1.49]));
    }
    served.position.set(0.03, 0.68, 1.8); served.rotation.y = 1.27; scene.add(served, box(0.1, 0.06, 0.1, '#20242c', [0.45, 0.68, 1.5]));
    for (const x of [-2.9, -1, 0.9, 2.8]) scene.add(box(1.5, 0.16, 0.24, '#a8703f', [x, 0, 3.05]), ...[-0.5, -0.17, 0.17, 0.5].flatMap(dx => [0, 1, 2].map(i => ball(0.1, ['#6fa04a', '#7fb257', '#5f9140'][i], [x + dx + Math.sin(i * 2.1) * 0.06, 0.2 + i * 0.035, 3.05 + Math.cos(i * 2.1) * 0.05]))));
  },

  actors: {
    Guest: { look: { hair: '#d9a441', cut: 'long' }, home: CHAIR, comesFrom: [[-7, 0.55], [CHAIR[0], 0.55]], sitsNextTo: [CHAIR[0], 0.98], screen: { at: [0.45, 0.95, 1.5], facing: -0.5, from: CHAIR }, waits: () => 'Waits for the burger' },
    Grill: {
      look: { shirt: '#ffffff', trousers: '#4d5663', hat: 'toque', apron: '#b5402a' }, home: grillHome, screen: { at: [-1.9, 1.87, -2.9], from: [-2.7, -2.46] }, waits: see => see.GrillBoard?.pattiesToGrill ? 'Has patties to grill' : 'Waits for orders',
      work: {
        async GrillPatties(me, { count }) {
          me.does('Fetches the patties'); await before(me, [-3.1, -2.35], Math.PI);
          const dish = plate(); dish.position.set(-3.1, 1, -2.8); me.person!.root.parent!.add(dish);
          for (let i = 0; i < count; i++) { const raw = patty(); raw.position.y = 0.02 + i * 0.046; dish.add(raw); grilling.push(raw); }
          await me.take(dish); await before(me, grillHome);
          me.does('Grills');
          for (const [i, raw] of grilling.entries()) { await me.put(raw, counter, [-3.2 + (i % 3) * 0.3, 0.063, -1.13 + Math.floor(i / 3) * 0.3]); cook(raw, 4); }
          dish.removeFromParent(); me.person!.left = null; await wait(4);
        },
      },
    },
    Assembly: {
      look: { shirt: '#f4ead9', apron: '#3f7a5a', cut: 'bun' }, home: assemblyHome, screen: { at: [0.35, 1.87, -2.9], from: [-0.33, -2.46] }, waits: see => see.AssemblyBoard?.next?.length ? 'Waits for patties' : 'Waits for orders',
      work: {
        async FinishBurger(me) {
          await before(me, assemblyHome); me.does('Assembles the burger');
          await until(() => warm.children.length > 1);
          const made = burger = new Group(); made.position.set(...BOARD); counter.add(made);
          for (const [i, { height, make }] of layers.entries()) {
            const part = make?.() ?? warm.children.at(-1)!;
            if (make) { part.position.set([-0.95, 0, -0.52, -0.27, -0.02, -0.95][i], 0.1, -0.74); counter.add(part); }
            await me.put(part, made, [0, height, 0]);
          }
        },
      },
    },
    Counter: {
      look: { shirt: '#3f6f9e', apron: '#f4ead9', cut: 'long', hair: '#a8522a' }, home: [2.2, -0.15], screen: { at: [3.05, 1.87, -0.72], facing: -0.1, from: [2.27, -0.26] }, waits: see => see.CounterBoard?.ready?.length ? 'Has an order to hand over' : 'Waits for finished burgers',
      work: {
        async HandOverOrder(me, data) {
          await until(() => !!order); me.does(`Brings order ${data.order} to the table`);
          await before(me, [READY[0], -0.15], Math.PI); await me.take(order!);
          await me.go([READY[0], LANE], [TABLE[0] - 0.24, LANE], [TABLE[0] - 0.24, TABLE[1] - 0.82]); await me.face(0);
          await me.put(order!, served, [0, 0, 0]);
          await me.go([TABLE[0] - 0.24, LANE], [2.2, LANE]);
        },
      },
    },
  },

  happens: {
    PattiesGrilled: (_, { Grill }) => Grill.do(async me => {
      me.does('Brings the patties to the assembly'); await before(me, grillHome);
      for (const [i, done] of grilling.splice(0).entries()) { await me.take(done); await before(me, [-1.75, -1.8], 0.1); await me.put(done, warm, [i % 2 ? 0.12 : -0.12, 0.036 + Math.floor(i / 2) * 0.05, 0]); await before(me, grillHome); }
    }),
    BurgerFinished: (data, { Assembly }) => Assembly.do(async me => {
      if (!burger) return;
      me.does('Puts the burger on its tray'); const mine = tray(data.order); mine.position.set(...READY); counter.add(mine);
      await before(me, assemblyHome); await me.take(burger); await before(me, [READY[0], -1.8]); await me.put(burger, mine, [0, 0.024, 0]);
      burger = undefined; order = mine;
    }),
    OrderHandedOver: (_, { Guest }) => Guest.do(async me => {
      const eaten = order?.children.at(-1); if (!eaten || !me.person) return;
      await wait(1.5); me.does('Eats'); await me.take(eaten, [0, 0.42, 0.3]);
      for (const left of [0.8, 0.6, 0.4, 0.001]) { me.person.left = eaten; eaten.position.set(0, 0.56, 0.24); await wait(0.35); eaten.scale.setScalar(left); eaten.position.set(0, 0.42, 0.3); await wait(0.5); }
      me.person.left = null; eaten.removeFromParent(); me.does('Has eaten');
    }),
  },
});
