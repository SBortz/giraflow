/** What they work with: patties, burgers and trays */
import { Color, Group, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import { ball, box, disc, sign, solid, turned, type Point } from './shapes';

const RAW = new Color('#d9706a'), DONE = new Color('#5f3520');
export type Patty = Mesh<any, MeshStandardMaterial>;
export const patty = () => { const mesh = disc(0.1, 0.045, '#ffffff') as Patty; mesh.material = mesh.material.clone(); cook(mesh, 0); return mesh; };
export const cook = (patty: Patty, done: number) => patty.material.color.lerpColors(RAW, DONE, done);

const bunTop = new SphereGeometry(0.11, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1);
const top = () => {
  const bun = new Group().add(solid(bunTop, '#d9923f'), disc(0.11, 0.015, '#f3d39a', [0, -0.008, 0]));
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.022 * Math.sqrt(i); bun.add(ball(0.008, '#fff1cf', [Math.cos(a) * r, 0.082 - r * r * 4.5, Math.sin(a) * r])); }
  return bun;
};
const slice = () => { const cheese = box(0.19, 0.012, 0.19, '#ffc530'); cheese.rotation.y = 0.6; return new Group().add(cheese); };
const leaf = () => {
  const lettuce = new Group().add(disc(0.11, 0.014, '#7cb83f'));
  for (let i = 0; i < 9; i++) lettuce.add(ball(0.024, i % 2 ? '#8ccb4a' : '#6dab35', [Math.cos(i * 0.698) * 0.108, 0.006, Math.sin(i * 0.698) * 0.108]));
  return lettuce;
};
/** The layers of a burger from the bottom to the top, where they are taken from, and how high they lie. The patty comes from the grill */
export const layers: { name: string; make?: () => Group | Mesh; from: Point; height: number }[] = [
  { name: 'bun', make: () => disc(0.11, 0.045, '#e0a04f'), from: [-0.95, 1.05, -0.74], height: 0 },
  { name: 'patty', from: [0, 0, 0], height: 0.045 },
  { name: 'cheese', make: slice, from: [-0.52, 1.05, -0.74], height: 0.09 },
  { name: 'lettuce', make: leaf, from: [-0.27, 1.05, -0.74], height: 0.102 },
  { name: 'tomato', make: () => disc(0.095, 0.02, '#d8402f'), from: [-0.02, 1.05, -0.74], height: 0.116 },
  { name: 'top', make: top, from: [-0.95, 1.05, -0.74], height: 0.142 },
];

/** A tray with the letter of its order */
export function tray(order: string, table: number) {
  const card = new Group().add(box(0.17, 0.13, 0.012, '#fffdf6'));
  for (const turn of [0, Math.PI]) { const letter = sign(order, 0.15, 0.11, '#b5402a'); letter.rotation.y = turn; letter.position.set(0, 0.065, turn ? -0.008 : 0.008); card.add(letter); }
  card.position.set(0.19, 0.02, 0.13); card.rotation.x = -0.25; card.name = `Order ${order}, table ${table}`;
  return new Group().add(emptyTray(), card);
}
export const emptyTray = () => new Group().add(box(0.54, 0.02, 0.42, '#b5402a'), box(0.49, 0.006, 0.37, '#fbf1dc', [0, 0.018, 0]));
/** Three burgers side by side, more of them on top */
export const onTray = (i: number): Point => [[-0.13, 0.13, 0][i % 3], 0.024 + Math.floor(i / 3) * 0.2, [-0.09, -0.09, 0.09][i % 3]];
export const plate = () => turned([[0, 0], [0.08, 0], [0.15, 0.02], [0.145, 0.026], [0.08, 0.01], [0, 0.01]], '#f7f4ee');
