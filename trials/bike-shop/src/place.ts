import { Group, TorusGeometry } from 'three';
import { definePlace, box, disc, solid, sign, move, wait } from './kit';

const ink = '#192f35',
  teal = '#00675f',
  wood = '#dba469',
  orange = '#f47134';
const bike = new Group(),
  shop = new Group();
const tire = (r: number, t: number, c: string, x: number, y: number, z = 0) =>
  solid(new TorusGeometry(r, t, 8, 48), c, [x, y, z]);
function tube(x: number, y: number, X: number, Y: number, color = '#0084ff', size = 0.042, z = 0) {
  const rod = box(size, Math.hypot(X - x, Y - y), size, color, [(x + X) / 2, (y + Y) / 2, z]);
  rod.rotation.z = Math.atan2(x - X, Y - y);
  bike.add(rod);
}
for (const x of [-0.57, 0.57]) {
  bike.add(tire(0.33, 0.037, '#131d26', x, 0.37), tire(0.292, 0.012, '#bbc9cc', x, 0.37));
  for (let i = 0; i < 12; i++)
    tube(
      x,
      0.37,
      x + 0.29 * Math.cos((i * Math.PI) / 6),
      0.37 + 0.29 * Math.sin((i * Math.PI) / 6),
      '#879598',
      0.008,
    );
}
tube(-0.57, 0.37, -0.06, 0.33);
tube(-0.57, 0.37, -0.21, 0.86);
tube(-0.06, 0.33, -0.24, 0.98);
tube(-0.06, 0.33, 0.39, 0.81);
tube(-0.2, 0.8, 0.36, 0.92);
tube(0.57, 0.37, 0.32, 1.09);
tube(0.32, 1.09, 0.19, 1.12, ink, 0.04);
bike.add(
  box(0.26, 0.07, 0.12, ink, [-0.26, 0.98, 0]),
  box(0.045, 0.04, 0.44, ink, [0.2, 1.1, 0]),
  tire(0.095, 0.014, ink, -0.06, 0.33, 0.055),
);
tube(-0.06, 0.33, 0.02, 0.22, ink, 0.027, 0.06);
bike.add(box(0.11, 0.03, 0.09, ink, [0.02, 0.21, 0.09]));
const brake = box(0.13, 0.068, 0.11, orange, [0.46, 0.65, 0]);
const tag = box(0.14, 0.19, 0.022, orange, [0.19, 0.68, 0.083]);
bike.add(tag, brake);
tag.visible = false;
tag.material = tag.material.clone();
brake.material = brake.material.clone();
const bill = box(0.22, 0.02, 0.27, '#fff8dc', [2.93, 0.83, -1.08]);
const badge = (title: string, w: number, h: number, x: number, y: number, z: number) => {
  const s = sign(title, w, h, '#fff7dc', teal);
  s.position.set(x, y, z);
  shop.add(s);
};
export default definePlace({
  width: 8.8,
  depth: 5.7,
  colors: { wall: '#f4ead6', floor: '#c89f75', ground: '#b6ccc1', trim: teal },
  furnish(scene) {
    scene.add(shop);
    bike.position.set(-2.35, 0, -0.32);
    shop.add(
      bike,
      box(1.95, 0.82, 0.51, teal, [-2.43, 0, -0.95]),
      box(2.03, 0.065, 0.6, wood, [-2.43, 0.82, -0.95]),
    );
    badge('BIKE REPAIR', 1.68, 0.33, -2.43, 0.5, -0.68);
    shop.add(
      box(2.14, 0.024, 1.18, ink, [0.12, 0, -0.46]),
      disc(0.28, 0.06, teal, [0.1, 0, -0.5]),
      disc(0.045, 1.02, teal, [0.1, 0, -0.5]),
    );
    shop.add(box(1, 0.83, 0.53, wood, [3.14, 0, -1.06]), bill);
    badge('PICKUP', 0.86, 0.23, 3.14, 0.54, -0.78);
    for (const x of [-1.36, 2]) {
      shop.add(
        box(1.04, 1.21, 0.075, teal, [x, 1.28, -3.29]),
        tire(0.37, 0.047, ink, x, 1.96, -3.19),
        tire(0.32, 0.025, wood, x, 1.96, -3.19),
      );
      for (let i = -1; i <= 1; i++)
        shop.add(
          box(0.045, 0.28, 0.05, '#cedde0', [x + i * 0.24, 1.36, -3.18]),
          box(0.075, 0.14, 0.07, orange, [x + i * 0.24, 1.34, -3.15]),
        );
    }
    badge('CYCLE  /  WORKS', 1.64, 0.39, 3.49, 2.32, -3.31);
    for (let i = 0; i < 3; i++)
      shop.add(
        box(1.44, 0.32, 0.42, teal, [3.43, i * 0.35, -3.1]),
        box(0.43, 0.05, 0.06, wood, [3.43, i * 0.35 + 0.16, -2.86]),
      );
  },
  actors: {
    Owner: {
      home: [-3.22, -2.06],
      look: { shirt: teal, cut: 'short' },
      screen: { at: [-2.92, 1.8, -3.06], from: [-3.48, -2.58], width: 1.16 },
      waits: () => 'Waits for a bike',
      work: {
        async CheckInBike(me) {
          me.does('Checks the bike at the counter');
          await me.go([-1.19, -1.56], [-1.19, -0.4]);
          await me.face(-1.57);
          await me.handle(brake, 1);
          await me.go([-1.19, -1.5]);
        },
      },
    },
    Mechanic: {
      home: [0.46, -1.61],
      look: { shirt: orange, apron: ink, hat: 'cap' },
      screen: { at: [0.36, 1.8, -3.06], from: [-0.24, -2.58], width: 1.16 },
      waits: (s) => (s.Workbench?.waiting.length ? 'Waits for the next repair step' : 'Waits for a bike'),
      work: {
        async ReportExtraCost(me) {
          me.does('Checks the brake pads');
          await me.go([0.56, -0.96]);
          await me.face(0);
          await me.handle(brake, 1.4);
        },
        async FinishRepair(me) {
          me.does('Fits new brakes and fixes the flat');
          await me.go([0.56, -0.96]);
          await me.face(0);
          await me.handle(brake, 1.6);
          brake.material.color.set(ink);
          await me.handle(tag, 0.8);
        },
      },
    },
    Customer: {
      home: [2.27, -0.56],
      facing: -0.5,
      look: { shirt: '#e5aa26', cut: 'bun' },
      screen: { at: [3.38, 1.145, -0.98], from: [2.84, -0.46], facing: -0.45, width: 0.39 },
      waits: (s) =>
        s.RepairStatus?.status === 'Ready' ? 'Can collect the bike' : 'Waits for news about the bike',
      work: {
        async AcceptExtraCost(me) {
          me.does('Checks the new total against the estimate');
          await me.handle(bill, 1);
        },
      },
    },
  },
  happens: {
    BikeCheckedIn: (_, a) =>
      a.Owner.do(async (me) => {
        me.does('Rolls the bike to the stand');
        tag.visible = true;
        await me.go([-1.14, -1.48], [-1.14, -0.88]);
        await me.face(0);
        await Promise.all([me.go([-0.32, -0.93]), move(bike, shop, [0.12, 0.31, -0.34], 1.35, 0.03)]);
      }),
    ExtraCostReported: () => {
      tag.material.color.set('#ffb500');
    },
    ExtraCostAccepted: () => {
      tag.material.color.set('#00d68b');
    },
    RepairFinished: (_, a) =>
      a.Mechanic.do(async (me) => {
        me.does('Brings the bike to pickup');
        await me.go([0.23, -1]);
        await me.face(0);
        await Promise.all([me.go([1.63, 0.05]), move(bike, shop, [2.25, 0, 0.57], 1.45, 0.04)]);
        await wait(0.3);
      }),
  },
});
