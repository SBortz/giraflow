/** Where one looks from: at the whole place, or always with one person and their screen */
import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { room as size, type Actor } from './actors';
import { BACK } from './room';

const { lerp, clamp } = MathUtils, SIDE = -0.1;
const room = [-size.width / 2, size.width / 2].flatMap(x => [[0, BACK], [2.85, BACK], [0, BACK + size.depth]].map(([y, z]) => new Vector3(x, y, z)));

export class Director {
  readonly camera = new PerspectiveCamera(28, 1, 0.5, 80);
  private controls: OrbitControls;
  private offset = new Vector3(0, 10, 15);
  /** Somebody has turned the picture themselves. It stays like that until they choose somebody else */
  private turned = false;
  private started = false;

  constructor(element: HTMLElement) {
    this.controls = new OrbitControls(this.camera, element);
    Object.assign(this.controls, { enablePan: false, minPolarAngle: 0.4, maxPolarAngle: 1.35, minAzimuthAngle: -1, maxAzimuthAngle: 1, minDistance: 2.5, maxDistance: 40 });
    this.controls.addEventListener('start', () => { this.turned = true; });
  }
  resize(width: number, height: number) { this.camera.aspect = width / height; this.camera.updateProjectionMatrix(); this.turned = false; }
  cut() { this.turned = false; }
  /** At once, without the way there */
  jump() { this.turned = false; this.started = false; }

  /** Once for every picture, softly towards where it should be */
  update(place: Actor | undefined, dt: number) {
    const { target } = this.controls, { goal, offset } = place?.isHere ? this.follow(place) : this.overview(), k = this.started ? 1 - Math.exp(-dt * 3.5) : 1;
    this.started = true;
    target.lerp(goal, k);
    if (this.turned) this.offset.subVectors(this.camera.position, this.before); else this.offset.lerp(offset, k);
    this.camera.position.addVectors(target, this.offset);
    this.controls.update();
    this.before.copy(target);
  }
  private before = new Vector3();

  private from(up: number, far: number) { return new Vector3(Math.sin(SIDE) * Math.cos(up), Math.sin(up), Math.cos(SIDE) * Math.cos(up)).multiplyScalar(far); }
  private get tan() { return Math.tan(this.camera.fov * Math.PI / 360); }

  /** As near as possible, with the whole restaurant in the picture */
  private overview() {
    const { aspect } = this.camera, goal = new Vector3(0, 0.75, BACK + size.depth / 2 - 0.2), back = this.from(aspect < 1.1 ? 0.72 : 0.6, 1), right = new Vector3(0, 1, 0).cross(back).normalize(), up = back.clone().cross(right);
    const far = Math.max(...room.map(corner => { const at = corner.clone().sub(goal); return at.dot(back) + Math.max(Math.abs(at.dot(right)) / aspect, Math.abs(at.dot(up))) / this.tan; }));
    return { goal, offset: back.multiplyScalar(far * 1.01) };
  }
  /** Person and screen together, as long as they are near each other. On the way only the person, and more from above, over the tables */
private follow({ person, device, screen }: Actor) {
    const it = device.getWorldPosition(new Vector3()), phone = screen.kind === 'phone';
    if (!person) return { goal: it, offset: this.from(0.3, Math.max(0.95, 0.95 / this.camera.aspect) / this.tan) };
    const me = person.root.position, near = clamp((3.2 - Math.hypot(me.x - it.x, me.z - it.z)) / 1.2, 0, 1), wideScreen = screen.kind === 'desktop' ? 0.35 : 0;
    const goal = new Vector3(lerp(me.x, it.x, near * 0.5), lerp(1, phone ? 0.95 : 1.45, near), lerp(me.z, it.z, near * 0.5));
    const high = lerp(1.15, phone ? 0.85 : 1.5, near), wide = lerp(1, phone ? 0.95 : 1.4 + wideScreen, near);
    return { goal, offset: this.from(lerp(0.7, 0.42, near), Math.max(high, wide / this.camera.aspect) / this.tan) };
  }
}
