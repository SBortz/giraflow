/** Simple shapes, and how things get from one place to another */
import { BufferGeometry, CanvasTexture, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Quaternion, SphereGeometry, Sprite, SRGBColorSpace, Vector2, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { tween } from './time';

export type Point = [x: number, y: number, z: number];
const materials = new Map<string, MeshStandardMaterial>(), geometries = new Map<string, BufferGeometry>();
export const paintOf = (color: string, metal = 0) => {
  const key = color + metal;
  if (!materials.has(key)) materials.set(key, new MeshStandardMaterial({ color, roughness: metal ? 0.35 : 0.8, metalness: metal }));
  return materials.get(key)!;
};
const shape = (key: string, make: () => BufferGeometry) => { if (!geometries.has(key)) geometries.set(key, make()); return geometries.get(key)!; };

export function solid(geometry: BufferGeometry, color: string, at: Point = [0, 0, 0], metal = 0) {
  const mesh = new Mesh(geometry, paintOf(color, metal));
  mesh.castShadow = mesh.receiveShadow = true; mesh.position.set(...at);
  return mesh;
}
/** Stands on its point */
export const box = (w: number, h: number, d: number, color: string, [x, y, z]: Point = [0, 0, 0], metal = 0) =>
  solid(shape(`box ${w} ${h} ${d}`, () => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d, 0.1) * 0.25)), color, [x, y + h / 2, z], metal);
export const ball = (r: number, color: string, at?: Point) => solid(shape(`ball ${r}`, () => new SphereGeometry(r, 20, 14)), color, at);
/** A body turned around its axis, from [radius, height] pairs */
export const turned = (profile: [number, number][], color: string, at?: Point, metal = 0) =>
  solid(shape(`turned ${profile}`, () => new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 28)), color, at, metal);
/** A disc with a soft edge. Stands on its point */
export const disc = (r: number, h: number, color: string, at?: Point, metal = 0) => {
  const e = Math.min(h / 2, r / 2) * 0.8;
  return turned([[0, 0], [r - e, 0], [r - e * 0.3, e * 0.3], [r, e], [r, h - e], [r - e * 0.3, h - e * 0.3], [r - e, h], [0, h]], color, at, metal);
};
export const picture = (canvas: HTMLCanvasElement) => { const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace; texture.anisotropy = 4; return texture; };
/** A flat sign that looks to +z */
export function sign(text: string, width: number, height: number, color: string, background?: string) {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d')!;
  canvas.width = 512; canvas.height = Math.round(512 * height / width);
  if (background) { g.fillStyle = background; g.fillRect(0, 0, 512, canvas.height); }
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lines = text.split('\n'), line = canvas.height / lines.length;
  let size = line * 0.8; g.font = `700 ${size}px system-ui, sans-serif`;
  size *= Math.min(1, 470 / Math.max(...lines.map(text => g.measureText(text).width))); g.font = `700 ${size}px system-ui, sans-serif`;
  lines.forEach((text, i) => g.fillText(text, 256, line * (i + 0.54)));
  return new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map: picture(canvas), transparent: !background }));
}

const level = new Quaternion();
/** Brings a thing to a place in, on or at another one, in a small arc */
export function move(thing: Object3D, to: Object3D, at: Point, seconds = 0.3, arc = 0.1) {
  to.attach(thing);
  const from = thing.position.clone(), goal = new Vector3(...at), turn = thing.quaternion.clone();
  return tween(seconds, k => { thing.position.lerpVectors(from, goal, k).y += Math.sin(Math.PI * k) * arc; thing.quaternion.slerpQuaternions(turn, level, k); });
}
/** Takes a thing away for good, with the memory of its shapes and pictures */
export function discard(thing: Object3D) {
  thing.removeFromParent();
  thing.traverse(part => { if (part instanceof Mesh || part instanceof Sprite) { part.geometry.dispose(); part.material.map?.dispose(); } });
}
