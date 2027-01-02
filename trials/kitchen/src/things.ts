/** What they work with: patties, burgers and trays */
import { Color, Group, type Mesh, type MeshStandardMaterial } from 'three';
import { animate, ball, box, disc, sign, turned } from './kit';

export const patty = () => { const mesh = disc(0.1, 0.045, '#d9706a') as Mesh<any, MeshStandardMaterial>; mesh.material = mesh.material.clone(); return mesh; };
const RAW = new Color('#d9706a'), DONE = new Color('#5f3520');
/** Gets brown while it lies on the grill */
export const cook = (patty: Mesh<any, MeshStandardMaterial>, seconds: number) => { let t = 0; void animate(dt => { t = Math.min(1, t + dt / seconds); patty.material.color.lerpColors(RAW, DONE, t); return t === 1; }); };

/** The layers of a burger from the bottom to the top. The patty comes from the grill */
export const layers = [
  { height: 0, make: () => disc(0.11, 0.045, '#e0a04f') }, { height: 0.045 },
  { height: 0.09, make: () => { const cheese = new Group().add(box(0.19, 0.012, 0.19, '#ffc530')); cheese.children[0].rotation.y = 0.6; return cheese; } },
  { height: 0.102, make: () => new Group().add(disc(0.11, 0.014, '#7cb83f'), ...Array.from({ length: 9 }, (_, i) => ball(0.024, i % 2 ? '#8ccb4a' : '#6dab35', [Math.cos(i * 0.698) * 0.108, 0.006, Math.sin(i * 0.698) * 0.108]))) },
  { height: 0.116, make: () => disc(0.095, 0.02, '#d8402f') }, { height: 0.136, make: () => turned([[0, 0], [0.11, 0], [0.108, 0.03], [0.08, 0.065], [0, 0.08]], '#d9923f') },
];
/** A tray with the letter of its order */
export function tray(order: string) {
  const card = sign(order, 0.15, 0.13, '#b5402a', '#fffdf6'); card.position.set(0.19, 0.085, 0.13); card.rotation.x = -0.25;
  return new Group().add(box(0.54, 0.02, 0.42, '#b5402a'), box(0.49, 0.006, 0.37, '#fbf1dc', [0, 0.018, 0]), card);
}
export const plate = () => turned([[0, 0], [0.08, 0], [0.15, 0.02], [0.145, 0.026], [0.08, 0.01], [0, 0.01]], '#f7f4ee');
