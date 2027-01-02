/** The plain room: ground, floor, walls and light */
import { Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, Scene, SphereGeometry } from 'three';
import place from '../place';
import { ball, box, picture, solid } from './shapes';

export const scene = new Scene();
export const BACK = -3.4;
const colors = { ground: '#cfe0c3', floor: '#c48d5c', wall: '#f3e3c8', trim: '#b5402a', desk: '#8f5a3a', ...place.colors };
export const paint = colors;

export function buildRoom(width: number, depth: number) {
  const left = -width / 2, front = BACK + depth, add = (...things: Parameters<Scene['add']>) => scene.add(...things);
  scene.background = new Color(colors.ground);
  const sun = new DirectionalLight('#ffe2b8', 3.1), reach = Math.max(width, depth);
  sun.position.set(6, 11, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, far: 40 });
  add(sun, new HemisphereLight('#fff3df', '#b98d66', 1.5));

  const ground = new Mesh(new PlaneGeometry(90, 90), new MeshStandardMaterial({ color: colors.ground, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.03; ground.receiveShadow = true;
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d')!; canvas.width = canvas.height = 256;
  const shade = new Color(); for (let i = 0; i < 5; i++) { g.fillStyle = `#${shade.set(colors.floor).offsetHSL(0, 0, [0, -0.025, 0.02, -0.01, 0.015][i]).getHexString()}`; g.fillRect(0, i * 51.2, 256, 49.5); }
  const map = picture(canvas); map.wrapS = map.wrapT = RepeatWrapping; map.repeat.set(width / 1.3, depth / 1.3);
  const floor = new Mesh(new PlaneGeometry(width, depth), new MeshStandardMaterial({ map, roughness: 0.85 })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, BACK + depth / 2); floor.receiveShadow = true;
  // The front and the right are open, so that one can look in
  add(ground, floor, box(width + 0.12, 2.85, 0.12, colors.wall, [0, 0, BACK - 0.06]), box(0.12, 2.85, depth * 0.55, colors.wall, [left - 0.06, 0, BACK + depth * 0.275]), box(width - 0.1, 0.06, 0.03, colors.trim, [0, 0.95, BACK + 0.02]));
  for (const [x, z, size] of [[left - 2.6, -2.6, 1], [left - 3.8, 3, 0.85], [-left + 2.4, -3, 0.9], [-left + 3.4, 1.6, 1.05], [left * 0.5, BACK - 3, 1], [-left * 0.6, BACK - 3.4, 1.1]])
    add(solid(new SphereGeometry(0.12, 10, 8).scale(1, 6, 1), '#7d5135', [x, 0.5, z]), ...[0, 1, 2].map(i => ball(size * 0.7, ['#6fa04a', '#7fb257', '#5f9140'][i], [x + Math.sin(i * 2.1) * size * 0.42, 0.8 + size * (0.63 + i * 0.25), z + Math.cos(i * 2.1) * size * 0.35])));
  place.furnish?.(scene);
}
