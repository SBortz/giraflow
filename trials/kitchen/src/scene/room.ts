/** The restaurant: kitchen at the back, one long counter, three tables in front of it */
import { CanvasTexture, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, PointLight, RepeatWrapping, Scene, SphereGeometry } from 'three';
import { ball, box, disc, discard, move, picture, sign, solid, turned, type Point } from './shapes';
import { emptyTray, plate } from './things';
import type { Spot } from './person';
import { animate } from './time';

export const scene = new Scene();
scene.background = new Color('#cfe0c3');
const add = (...things: Object3D[]) => scene.add(...things);

const sun = new DirectionalLight('#ffe2b8', 3.1);
sun.position.set(6, 11, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, far: 30 });
add(sun, new HemisphereLight('#fff3df', '#b98d66', 1.5));
for (const x of [-2.6, 0.6]) { const lamp = new PointLight('#ffb765', 5, 6); lamp.position.set(x, 2.2, -2.5); add(lamp); }

/** A floor whose pattern is drawn once and repeated */
function floor([x0, z0]: Spot, [x1, z1]: Spot, y: number, metres: number, draw: (g: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256; draw(canvas.getContext('2d')!);
  const map: CanvasTexture = picture(canvas); map.wrapS = map.wrapT = RepeatWrapping; map.repeat.set((x1 - x0) / metres, (z1 - z0) / metres);
  const ground = new Mesh(new PlaneGeometry(x1 - x0, z1 - z0), new MeshStandardMaterial({ map, roughness: 0.85 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); ground.receiveShadow = true; add(ground);
}
const plain = (...colors: string[]) => (g: CanvasRenderingContext2D) => colors.forEach((color, i) => { g.fillStyle = color; g.fillRect(0, i * 256 / colors.length, 256, 256 / colors.length - (colors.length > 1 ? 2 : 0)); });
const tiles = (a: string, b: string) => (g: CanvasRenderingContext2D) => { for (const i of [0, 1, 2, 3]) { g.fillStyle = (i + (i >> 1)) % 2 ? a : b; g.fillRect((i % 2) * 128, (i >> 1) * 128, 126, 126); } };
floor([-40, -40], [40, 40], -0.03, 80, plain('#cfe0c3'));
floor([-40, -0.1], [-3.8, 1.2], -0.02, 1.2, tiles('#d9d0c2', '#d3c9ba'));
floor([-3.8, -3.4], [3.9, -0.6], 0, 1, tiles('#e9e2d6', '#d8cfbf'));
floor([-3.8, -0.6], [3.9, 2.9], 0.002, 1.3, plain('#c48d5c', '#bd8453', '#c99462', '#c08857', '#c79060'));

// Walls: behind the kitchen and on the left, with the entrance. The front and the right are open, so that one can look in
add(box(7.84, 2.85, 0.12, '#f3e3c8', [0.03, 0, -3.42]), box(0.12, 2.85, 3.3, '#f3e3c8', [-3.86, 0, -1.8]), box(0.12, 0.85, 1.6, '#f3e3c8', [-3.86, 0, 2.1]), box(0.2, 0.06, 1.66, '#a8703f', [-3.86, 0.85, 2.1]));
add(box(7.6, 0.06, 0.03, '#b5402a', [0.05, 1.3, -3.35]));
// Along the back wall: fridge, worktop with an oven, shelf, menu
add(box(1, 1.95, 0.62, '#dfe5e8', [-3.25, 0, -3.04], 0.3), box(0.04, 0.5, 0.05, '#8d979c', [-2.87, 1.05, -2.7], 0.6), box(0.98, 0.015, 0.02, '#9aa5aa', [-3.25, 0.85, -2.725]));
add(box(5.1, 0.88, 0.58, '#7d5135', [-0.1, 0, -3.06]), box(5.2, 0.05, 0.62, '#f4ead9', [-0.1, 0.88, -3.05]), box(0.7, 0.5, 0.03, '#2e2a2a', [-0.7, 0.2, -2.76]), box(0.6, 0.03, 0.05, '#c9ced1', [-0.7, 0.74, -2.73], 0.6));
add(box(0.95, 0.05, 0.28, '#a8703f', [-0.8, 1.7, -3.22]));
for (const [i, color] of ['#d8402f', '#e9b93a', '#7cb83f'].entries()) add(disc(0.09, 0.2 + (i % 2) * 0.06, color, [-1.1 + i * 0.3, 1.75, -3.2]), disc(0.07, 0.03, '#8a5a34', [-1.1 + i * 0.3, 1.95 + (i % 2) * 0.06, -3.2]));
for (const x of [1.3, 1.6, 2.1]) for (let i = 0; i < 4; i++) { const dish = plate(); dish.position.set(x, 0.93 + i * 0.03, -3.05); add(dish); }
const menu = sign('BURGERS\n1 · 2 · 3', 1, 0.5, '#fff3d6', '#34413a'); menu.position.set(1.7, 2.1, -3.33); add(menu, box(1.08, 0.58, 0.03, '#a8703f', [1.7, 1.81, -3.355]));

/** The long counter. Everything on it stands at its height */
export const counter = new Group(); counter.position.y = 0.95; add(counter);
for (const [name, from, to, color] of [['GRILL', -3.7, -1.6, '#8f3a2b'], ['ASSEMBLY', -1.6, 0.55, '#b9662f'], ['COUNTER', 0.55, 2.4, '#8f3a2b']] as const) {
  const plaque = sign(name, 1.3, 0.3, '#fff3d6'); plaque.position.set((from + to) / 2, 0.5, -0.544);
  add(box(to - from - 0.01, 0.89, 0.84, color, [(from + to) / 2, 0, -0.98]), plaque);
}
add(box(6.2, 0.06, 0.92, '#e8cfa6', [-0.65, 0.89, -0.98]));
counter.add(box(1.2, 0.05, 0.74, '#4a4d52', [-2.9, 0, -0.98], 0.5), box(1.1, 0.012, 0.64, '#26282b', [-2.9, 0.05, -0.98], 0.3));
/** Where a patty lies on the grill */
export const onGrill = (i: number): Point => [-3.2 + (i % 3) * 0.3, 0.063, -1.13 + Math.floor(i / 3) * 0.3];
/** The warm plate between grill and assembly */
export const warm = new Group(); warm.position.set(-1.2, 0, -1.02); counter.add(warm);
warm.add(box(0.52, 0.035, 0.4, '#c9ced1', [0, 0, 0], 0.5));
export const onWarm = (i: number): Point => [i % 2 ? 0.12 : -0.12, 0.036 + Math.floor(i / 2) * 0.05, 0];
export const board: Point = [-0.5, 0.025, -1.12];
counter.add(box(0.42, 0.025, 0.34, '#a8703f', [board[0], 0, board[2]]));
for (const [x, color] of [[-0.95, '#e0a04f'], [-0.52, '#ffc530'], [-0.27, '#7cb83f'], [-0.02, '#d8402f']] as const) {
  counter.add(box(0.23, 0.07, 0.24, '#f7f4ee', [x, 0, -0.74]));
  for (let i = 0; i < 4; i++) { const some = ball(0.055, color, [x + (i % 2 - 0.5) * 0.09, 0.07, -0.74 + ((i >> 1) - 0.5) * 0.09]); some.scale.y = 0.6; counter.add(some); }
}
export const trays: Point = [0.42, 0, -0.95];
for (let i = 0; i < 4; i++) { const spare = emptyTray(); spare.position.set(trays[0], i * 0.025, trays[2]); spare.rotation.y = Math.PI / 2; counter.add(spare); }
/** Where the trays of the open orders stand on the counter */
export const onCounter = (i: number): Point => [1 + (i % 3) * 0.56, 0, -0.77 - Math.floor(i / 3) * 0.43];

// Steam, as long as something lies on the grill
const steam = Array.from({ length: 6 }, () => { const puff = new Mesh(new SphereGeometry(0.06, 10, 8), new MeshStandardMaterial({ color: '#ffffff', transparent: true, depthWrite: false })); counter.add(puff); return puff; });
export const grill = { busy: false };
let age = 0, strength = 0;
animate(dt => {
  age += dt * 0.5; strength += ((grill.busy ? 1 : 0) - strength) * Math.min(1, dt * 2);
  steam.forEach((puff, i) => { const k = (age + i / 6) % 1; puff.position.set(-3.15 + (i * 0.37) % 0.6, 0.1 + k * 0.4, -0.75 - (i % 3) * 0.1); puff.scale.setScalar(0.5 + k); puff.material.opacity = 0.35 * (1 - k) * strength; });
  return false;
});

/** Guests come and go behind the tables, so that they never walk between somebody and the camera. The counter staff has the lane next to them */
export const LANE = 0.55, STAFF_LANE = 0.05;
export type Table = { number: number; chair: Spot; beside: Spot; angle: number; /** Where the phone stands */ stand: Object3D; /** Where the tray goes */ serve: Object3D; /** Where the counter staff puts it down */ staff: Spot };
export const tables: Table[] = [-2, 0.2, 2.4].map((x, i) => {
  const z = 1.7, angle = 1.27, top = new Group(), stand = new Object3D(), serve = new Object3D(), chair: Spot = [x - Math.sin(angle) * 0.72, z - Math.cos(angle) * 0.72];
  top.position.set(x, 0.68, z); stand.position.set(0.27, 0.5, -0.2); stand.rotation.y = -0.4; serve.position.set(-0.17, 0, 0.1); serve.rotation.y = angle;
  const number = sign(String(i + 1), 0.13, 0.13, '#b5402a', '#fffdf6'); number.position.set(0.25, 0.1, 0.345); number.rotation.x = -0.25;
  const holder = box(0.15, 0.15, 0.012, '#a8703f', [0.25, 0.02, 0.335]); holder.rotation.x = -0.25;
  top.add(disc(0.55, 0.045, '#e8cfa6', [0, -0.045, 0]), turned([[0, -0.68], [0.2, -0.68], [0.18, -0.65], [0.045, -0.62], [0.04, -0.04], [0, -0.04]], '#6b4a33'), number, holder, stand, serve);
  add(top, disc(0.19, 0.06, '#b5402a', [chair[0], 0.37, chair[1]]), turned([[0, 0], [0.16, 0], [0.15, 0.03], [0.035, 0.05], [0.035, 0.38], [0, 0.38]], '#6b4a33', [chair[0], 0, chair[1]]));
  return { number: i + 1, chair, beside: [chair[0], chair[1] - 0.5], angle, stand, serve, staff: [x - 0.24, z - 0.82] };
});

// At the entrance: a mat, and the shelf for the empty trays
const mat = sign('WELCOME', 1.1, 0.5, '#fff3d6', '#8f3a2b'); mat.rotation.set(-Math.PI / 2, 0, 0); mat.position.set(-4.5, 0.012, LANE); mat.receiveShadow = true;
add(mat, box(0.5, 0.85, 0.62, '#7d5135', [-3.5, 0, 1.75]));
const returned = new Group(); returned.position.set(-3.5, 0.85, 1.75); add(returned);
export const returnShelf = { way: [-3.45, 1.1] as Spot, take: (trays: Object3D) => { if (returned.children.length > 4) [...returned.children].forEach(discard); return move(trays, returned, [0, returned.children.length * 0.026, 0]); } };

// What the screen of the counter stands on, and those of grill and assembly hang on
add(box(0.09, 1.3, 0.09, '#20242c', [3.05, 0, -0.79]), box(0.5, 0.04, 0.4, '#20242c', [3.05, 0, -0.79]));
for (const x of [-1.9, 0.35]) add(box(0.12, 0.12, 0.45, '#20242c', [x, 1.94, -3.15]));

// Plants and trees
const bush = (x: number, z: number, size: number, y = 0) => [0, 1, 2].map(i => ball(size, ['#6fa04a', '#7fb257', '#5f9140'][i], [x + Math.sin(i * 2.1) * size * 0.6, y + size * (0.9 + i * 0.35), z + Math.cos(i * 2.1) * size * 0.5]));
for (const x of [-2.9, -1, 0.9, 2.8]) add(box(1.5, 0.16, 0.24, '#a8703f', [x, 0, 3.1]), ...[-0.5, -0.17, 0.17, 0.5].flatMap(dx => bush(x + dx, 3.1, 0.1, 0.11)));
add(turned([[0, 0], [0.15, 0], [0.2, 0.36], [0, 0.36]], '#b5402a', [3.4, 0, -2.9]), ...bush(3.4, -2.9, 0.26, 0.3));
for (const [x, z, size] of [[-6.2, -2.4, 1], [-7.6, 3.4, 0.8], [6, -3, 0.9], [7, 1.4, 1.05], [-9.6, -1.6, 1.1], [9.8, -1.6, 0.9], [-3, -6.4, 1], [3.4, -6.8, 1.1], [0.2, -7.4, 0.9]])
  add(solid(new SphereGeometry(0.12, 10, 8).scale(1, 6, 1), '#7d5135', [x, 0.5, z]), ...bush(x, z, size * 0.7, 0.8));
