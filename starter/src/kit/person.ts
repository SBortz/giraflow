/** A figure with body, head, arms and legs that walks, turns, sits and takes things into its hands */
import { CapsuleGeometry, CylinderGeometry, DoubleSide, Group, MathUtils, Mesh, MeshBasicMaterial, Object3D, SphereGeometry, Sprite, SpriteMaterial, TorusGeometry, Vector3 } from 'three';
import { ball, box, disc, move, picture, solid, turned, type Point } from './shapes';
import { animate, tween, wait } from './time';

export type Spot = [x: number, z: number];
export type Look = { skin: string; hair: string; shirt: string; trousers: string; cut?: 'short' | 'long' | 'bun'; hat?: 'toque' | 'cap'; apron?: string };

const HIP = 0.8, SEAT = 0.5, LEG = 0.37, ARM = 0.31, down = new Vector3(0, -1, 0), { clamp, lerp } = MathUtils;
const limb = (r: number, length: number, color: string) => { const mesh = solid(new CapsuleGeometry(r, length, 6, 12), color, [0, -length / 2, 0]); return new Group().add(mesh); };
const nearest = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** The two parts of the clock above the head of somebody who waits */
const dial = (draw: (g: CanvasRenderingContext2D) => void) => { const canvas = document.createElement('canvas'), g = canvas.getContext('2d')!; canvas.width = canvas.height = 128; g.strokeStyle = '#3a2c22'; g.fillStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = 10; draw(g); return picture(canvas); };
const clockParts = [dial(g => { g.arc(64, 64, 56, 0, 7); g.fill(); g.stroke(); }), dial(g => { g.moveTo(64, 24); g.lineTo(64, 64); g.lineTo(88, 64); g.stroke(); })];

export class Person {
  readonly root = new Group();
  /** What is carried lives in here: x to the left hand, y up from the hip, z to the front */
  readonly body = new Group();
  /** What the hands reach for. Without it they hang down and swing */
  left: Object3D | null = null;
  right: Object3D | null = null;
  /** What they look at, even if their hands do something else */
  gaze: Object3D | null = null;
  /** Since when they wait, in seconds. Shown as a clock above the head */
  waiting = 0;
  private hips = new Group();
  private head = new Group();
  private legs: { thigh: Group; shin: Group }[] = [];
  private arms: { side: number; upper: Group; lower: Group; hand: Vector3 }[] = [];
  private clock = clockParts.map(map => new Sprite(new SpriteMaterial({ map, depthWrite: false, toneMapped: false })));
  private phase = 0;
  private stride = 0;
  private walking = false;
  private seated = 0;

  constructor(look: Look, [x, z]: Spot, angle = 0) {
    this.root.position.set(x, 0, z); this.root.rotation.y = angle;
    this.root.add(this.hips, ...this.clock); this.hips.add(this.body);
    this.dress(look);
    this.clock.forEach((sprite, i) => { sprite.scale.setScalar(0.34); sprite.renderOrder = i; sprite.raycast = () => {}; });
    // Easier to hit with a finger than the figure itself
    const around = new Mesh(new CylinderGeometry(0.36, 0.36, 1.8)); around.visible = false; around.position.y = 0.9;
    this.root.add(around);
  }

  async walk(way: Spot[], speed = 1.45) {
    const { position, rotation } = this.root;
    for (const [x, z] of way) await animate(dt => {
      const dx = x - position.x, dz = z - position.z, left = Math.hypot(dx, dz);
      if (left < 0.01) return true;
      const turn = nearest(Math.atan2(dx, dz) - rotation.y), step = Math.min(left, speed * dt * clamp(1.5 - Math.abs(turn), 0, 1));
      this.walking = true;
      rotation.y += clamp(turn, -8 * dt, 8 * dt);
      position.x += dx / left * step; position.z += dz / left * step; this.phase += step * 4.3;
      return left - step < 0.01;
    });
    this.walking = false;
  }
  async face(angle: number) {
    const from = this.root.rotation.y, turn = nearest(angle - from);
    if (Math.abs(turn) > 0.02) await tween(Math.abs(turn) * 0.16 + 0.05, k => { this.root.rotation.y = from + turn * k; });
  }
  /** Sits down at a spot next to them, or gets up towards it */
  async sit([x, z]: Spot, down: boolean) {
    const { position } = this.root, from = position.clone();
    await tween(0.7, k => { position.set(lerp(from.x, x, k), 0, lerp(from.z, z, k)); this.seated = down ? k : 1 - k; });
  }
  /** Reaches for a thing and puts it somewhere else */
  async put(thing: Object3D, to: Object3D, at: Point, seconds = 0.3) {
    this.right = thing;
    await wait(0.15);
    await move(thing, to, at, seconds);
    this.right = null;
  }

  /** Once for every picture: legs, arms, head and clock follow what the figure does */
  update(dt: number, now: number) {
    const soft = (speed: number) => 1 - Math.exp(-dt * speed), { root, body, hips, head, seated } = this;
    this.stride += ((this.walking ? 1 : 0) - this.stride) * soft(10);
    hips.position.y = lerp(HIP, SEAT, seated) - Math.abs(Math.sin(this.phase)) * 0.025 * this.stride;
    this.legs.forEach(({ thigh, shin }, i) => {
      const phase = this.phase + i * Math.PI;
      thigh.rotation.x = -Math.sin(phase) * 0.5 * this.stride - seated * 1.5;
      shin.rotation.x = Math.max(0, Math.cos(phase)) * 0.85 * this.stride + seated * 1.5;
    });
    let far = 0;
    const swing = Math.sin(this.phase) * 0.22 * this.stride, rest = this.arms.map(({ side }) => new Vector3(side * lerp(0.26, 0.15, seated), lerp(-0.17, 0.25, seated), lerp(0.05 - side * swing, 0.27, seated)));
    const goals = [this.left, this.right].map((thing, i) => {
      if (!thing) return rest[i];
      const world = thing.getWorldPosition(new Vector3()), near = root.worldToLocal(world.clone());
      if (thing.parent !== body) far = Math.max(far, near.z - 0.42, Math.abs(near.x) - 0.45);
      return body.worldToLocal(world).add(new Vector3(this.arms[i].side * 0.03, -0.01, -0.03));
    });
    body.rotation.x += (clamp(far * 1.1, 0, 0.42) - body.rotation.x) * soft(8);
    this.arms.forEach((arm, i) => { arm.hand.lerp(goals[i], soft(16)); bend(arm); });

    const looksAt = this.gaze ?? this.right ?? this.left, at = looksAt && head.parent!.worldToLocal(looksAt.getWorldPosition(new Vector3())).sub(head.position);
    const yaw = at ? clamp(Math.atan2(at.x, at.z), -0.9, 0.9) : Math.sin(now * 0.5 + root.id) * 0.25 * (1 - this.stride), pitch = at ? clamp(Math.atan2(-at.y, Math.hypot(at.x, at.z)), -0.5, 0.5) : 0;
    head.rotation.y += (yaw - head.rotation.y) * soft(6); head.rotation.x += (pitch - body.rotation.x * 0.5 - head.rotation.x) * soft(6);

    this.clock.forEach((part, i) => {
      part.visible = this.waiting > 2; part.position.y = hips.position.y + 1.22;
      if (i) part.material.rotation = -this.waiting * 0.5; else part.material.color.setHSL(0.11, 1, lerp(1, 0.6, clamp(this.waiting / 30, 0, 1)));
    });
  }

  private dress({ skin, hair, shirt, trousers, cut = 'short', hat, apron }: Look) {
    const { body, hips, head } = this;
    const torso = turned([[0, -0.05], [0.14, -0.05], [0.165, 0.05], [0.15, 0.2], [0.18, 0.37], [0.15, 0.47], [0.07, 0.52], [0, 0.53]], shirt); torso.scale.z = 0.74;
    const belt = turned([[0, -0.1], [0.1, -0.1], [0.168, -0.03], [0.17, 0.04], [0, 0.05]], trousers); belt.scale.z = 0.78;
    hips.add(belt); body.add(torso, solid(new CylinderGeometry(0.055, 0.06, 0.12, 12), skin, [0, 0.54, 0]), head);
    if (apron) {
      const cloth = solid(new CylinderGeometry(0.185, 0.215, 0.6, 20, 1, true, -1.05, 2.1), apron, [0, 0.06, 0.012]); cloth.scale.z = 0.8;
      (cloth.material = cloth.material.clone()).side = DoubleSide; body.add(cloth);
    }
    for (const side of [1, -1]) {
      const thigh = limb(0.078, LEG, trousers), shin = limb(0.062, LEG, trousers), shoe = box(0.11, 0.08, 0.23, '#3b302a', [0, -LEG - 0.06, 0.045]);
      thigh.position.x = side * 0.088; shin.position.y = -LEG; shin.add(shoe); thigh.add(shin); hips.add(thigh); this.legs.push({ thigh, shin });
      const upper = limb(0.052, ARM, shirt), lower = limb(0.042, ARM, skin); lower.add(ball(0.055, skin, [0, -ARM - 0.01, 0]));
      upper.position.set(side * 0.19, 0.42, 0); body.add(upper, lower); this.arms.push({ side, upper, lower, hand: new Vector3(side * 0.26, -0.09, 0.05) });
      head.add(ball(0.022, '#2b211c', [side * 0.062, 0.02, 0.158]), ball(0.03, skin, [side * 0.17, -0.01, 0]));
      const cheek = ball(0.03, '#e88a72', [side * 0.095, -0.045, 0.128]); cheek.scale.z = 0.4; head.add(cheek);
    }
    head.position.y = 0.73;
    const skull = ball(0.172, skin); skull.scale.y = 1.07;
    const smile = new Mesh(new TorusGeometry(0.055, 0.009, 6, 14, Math.PI * 0.7), new MeshBasicMaterial({ color: '#8d3b30' })); smile.position.set(0, -0.045, 0.152); smile.rotation.set(0.25, 0, Math.PI * 1.15);
    head.add(skull, smile, ball(0.022, skin, [0, -0.02, 0.175]));
    const top = solid(new SphereGeometry(0.19, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), hair); top.rotation.x = -0.62; top.scale.y = 1.06; head.add(top);
    if (cut === 'long') { const back = ball(0.17, hair, [0, -0.12, -0.075]); back.scale.set(1.02, 1.25, 0.62); head.add(back); }
    if (cut === 'bun') head.add(ball(0.085, hair, [0, 0.19, -0.1]));
    if (hat === 'toque') head.add(turned([[0, 0], [0.165, 0], [0.165, 0.12], [0.21, 0.17], [0.2, 0.26], [0.12, 0.31], [0, 0.32]], '#ffffff', [0, 0.1, -0.02]));
    if (hat === 'cap') { const cap = solid(new SphereGeometry(0.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), apron ?? shirt, [0, 0.05, -0.01]), brim = disc(0.13, 0.018, apron ?? shirt, [0, 0.05, 0.15]); head.add(cap, brim); }
  }
}

/** Two bones from the shoulder to the hand. The elbow goes down and a little to the outside */
function bend({ side, upper, lower, hand }: { side: number; upper: Group; lower: Group; hand: Vector3 }) {
  const shoulder = upper.position, way = hand.clone().sub(shoulder), length = clamp(way.length(), 0.1, ARM * 2 - 0.002);
  way.normalize();
  const elbow = new Vector3(side * 0.6, -1, -0.4); elbow.addScaledVector(way, -elbow.dot(way)).normalize().multiplyScalar(Math.sqrt(ARM * ARM - length * length / 4)).addScaledVector(way, length / 2);
  upper.quaternion.setFromUnitVectors(down, elbow.clone().normalize());
  lower.position.copy(shoulder).add(elbow);
  lower.quaternion.setFromUnitVectors(down, way.multiplyScalar(length).sub(elbow).normalize());
}
