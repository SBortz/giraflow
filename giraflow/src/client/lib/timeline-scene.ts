/**
 * The timeline in space. Loaded only when somebody opens it, because three.js is large
 *
 * Time runs to the right. Actors stand at the top, commands and views in the middle, events at the bottom. Roles and
 * systems are behind each other, so the lanes need no height, and the connections between the levels can be seen.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { getCardLines } from './card-text';
import { buildColumns, type Connection, type TimelineItem, type TimelineViewModel } from './models';
import { type Bend, findRoutes, type Point } from './routes';
import type { TimelineElement } from './types';

type Type = TimelineElement['type'];

const CARD = { width: 3.1, height: 1.5, depth: 0.1 };
/** Wide enough between the cards for lines to swing up and down */
const PLACE = 4.7;
/** The length of the arrows */
const TIP = 0.26;
const LEVEL: Record<TimelineItem['position'], number> = { right: 3.1, center: 0, left: -3.1 };
const LANE_DEPTH = 2.6;
const SYMBOLS: Record<Type, string> = { event: '●', state: '◆', command: '▶', actor: '○' };
const FONT = "'JetBrains Mono', monospace";
/** Text gets blurry with less, but large models need too much memory with more */
const pixelsPerUnit = (cards: number) => (cards > 400 ? 60 : cards > 150 ? 100 : 160);

interface Card {
  item: TimelineItem;
  mesh: THREE.Mesh;
  materials: THREE.MeshBasicMaterial[];
}
interface Line {
  connection: Connection;
  curve: THREE.Curve<THREE.Vector3>;
  materials: THREE.MeshBasicMaterial[];
}

export interface Path {
  before: ReadonlySet<string>;
  after: ReadonlySet<string>;
}

export class TimelineScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 2000);
  private readonly controls: OrbitControls;
  private readonly sizes: ResizeObserver;
  private world = new THREE.Group();
  private cards = new Map<string, Card>();
  private lines: Line[] = [];
  private labels: THREE.Mesh[] = [];
  private length = 0;
  /** Where the last lane is */
  private back = 0;
  private colors: Record<Type | 'text' | 'muted' | 'background', string>;
  private lineColors: Record<Type, string>;
  private flight: { from: THREE.Vector3[]; to: THREE.Vector3[]; start: number } | null = null;
  private pulses: { mesh: THREE.Mesh; line: Line; offset: number }[] = [];
  private frame = 0;
  private readonly isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** @param onSelect With null if the click was next to all cards */
  constructor(
    private readonly container: HTMLElement,
    private readonly onSelect: (id: string | null) => void
  ) {
    const style = getComputedStyle(document.documentElement);
    const color = (name: string) => style.getPropertyValue(name).trim();
    this.colors = {
      event: color('--color-event'),
      state: color('--color-state'),
      command: color('--color-command'),
      actor: color('--color-actor'),
      text: color('--text-primary'),
      muted: color('--text-secondary'),
      background: color('--bg-primary'),
    };
    this.lineColors = {
      event: color('--text-event'),
      state: color('--text-state'),
      command: color('--text-command'),
      actor: color('--text-secondary'),
    };
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    container.append(this.renderer.domElement);
    this.scene.background = new THREE.Color(this.colors.background);
    this.scene.fog = new THREE.Fog(this.colors.background, 40, 120);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    // Along the timeline is what is needed most, so that is the simple way to drag
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    this.controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    this.controls.zoomToCursor = true;
    this.controls.minDistance = 4;
    // From behind or below, nothing could be read
    this.controls.minAzimuthAngle = -1.1;
    this.controls.maxAzimuthAngle = 1.1;
    this.controls.minPolarAngle = 0.5;
    this.controls.maxPolarAngle = 1.75;
    this.controls.addEventListener('change', () => this.requestRender());
    this.controls.addEventListener('start', () => (this.flight = null));

    const canvas = this.renderer.domElement;
    let down = { x: 0, y: 0 };
    canvas.addEventListener('pointerdown', e => (down = { x: e.clientX, y: e.clientY }));
    canvas.addEventListener('pointerup', e => {
      const isDrag = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5;
      if (!isDrag && e.button === 0) this.onSelect(this.cardAt(e));
    });
    canvas.addEventListener('pointermove', e => {
      if (e.buttons === 0) canvas.style.cursor = this.cardAt(e) ? 'pointer' : 'grab';
    });
    this.sizes = new ResizeObserver(() => this.resize());
    this.sizes.observe(container);
    this.resize();
  }

  /** Call again when the model has changed. The camera stays where it is */
  show({ items, laneConfig }: TimelineViewModel, connections: Connection[]): void {
    this.clear();
    const { eventSystems, actorRoles } = laneConfig;
    // The lane without a name is in front
    const laneOf = (item: TimelineItem) =>
      item.position === 'right'
        ? item.laneIndex
        : item.position === 'left'
          ? eventSystems.length - 1 - item.laneIndex
          : 0;
    const positions = new Map<string, THREE.Vector3>();
    const columns = buildColumns(items);
    for (const { start, items: column } of columns) {
      for (const item of column) {
        const position = new THREE.Vector3(
          (start + item.place) * PLACE,
          LEVEL[item.position],
          -laneOf(item) * LANE_DEPTH
        );
        positions.set(item.id, position);
        this.addCard(item, position, pixelsPerUnit(items.length));
      }
    }
    const last = columns.at(-1);
    this.length = last ? (last.start + last.width - 1) * PLACE : 0;

    this.back = -(Math.max(actorRoles.length, eventSystems.length) - 1) * LANE_DEPTH;
    actorRoles.forEach((role, i) => this.addLane(role || 'Actors', 'actor', LEVEL.right, -i * LANE_DEPTH));
    this.addLane('Commands and views', 'command', LEVEL.center, 0);
    eventSystems.forEach((system, i) =>
      this.addLane(system || 'Events', 'event', LEVEL.left, -(eventSystems.length - 1 - i) * LANE_DEPTH)
    );
    this.addLines(connections, positions);
    this.scene.add(this.world);
    this.requestRender();
  }

  /** The selected card and its path stay bright, everything else steps back */
  highlight(id: string | null, path: Path): void {
    const isIn = (other: string) => id === null || other === id || path.before.has(other) || path.after.has(other);
    for (const [other, { materials, mesh }] of this.cards) {
      setOpacity(materials, isIn(other) ? 1 : 0.18);
      mesh.scale.setScalar(other === id ? 1.12 : 1);
    }
    this.pulses.forEach(({ mesh }) => this.world.remove(mesh));
    this.pulses = [];
    for (const line of this.lines) {
      const { from, to, type } = line.connection;
      const isBefore = (to === id || path.before.has(to)) && path.before.has(from);
      const isAfter = (from === id || path.after.has(from)) && path.after.has(to);
      const isOnPath = isBefore || isAfter;
      setOpacity(line.materials, id === null ? 0.55 : isOnPath ? 1 : 0.06);
      if (id === null || !isOnPath || this.isCalm) continue;
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 12, 8),
        new THREE.MeshBasicMaterial({ color: this.lineColors[type] })
      );
      this.world.add(mesh);
      this.pulses.push({ mesh, line, offset: this.pulses.length * 0.13 });
    }
    this.requestRender();
  }

  /** Brings a card to the middle. Turns nobody around who has turned the view */
  flyTo(id: string): void {
    const target = this.cards.get(id)?.mesh.position.clone();
    if (!target) return;
    const offset = this.camera.position.clone().sub(this.controls.target);
    offset.setLength(Math.min(offset.length(), 24));
    this.fly(target, target.clone().add(offset));
  }

  /** The beginning, from a little above and from the left, so that the levels and lanes can be seen */
  start(): void {
    this.look(0, Math.min(this.length, 5 * PLACE), false);
  }

  /** Everything */
  overview(): void {
    this.look(0, this.length, true);
  }

  zoom(factor: number): void {
    const { target } = this.controls;
    const offset = this.camera.position.clone().sub(target).multiplyScalar(factor);
    offset.setLength(Math.max(this.controls.minDistance, offset.length()));
    this.fly(target.clone(), target.clone().add(offset));
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.sizes.disconnect();
    this.controls.dispose();
    this.clear();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  /** Looks at a part of the timeline, as near as possible */
  private look(from: number, to: number, isFlight: boolean): void {
    const [xs, ys, zs] = [
      [from - CARD.width / 2, to + CARD.width / 2],
      [LEVEL.left - CARD.height / 2, LEVEL.right + CARD.height / 2],
      [this.back, 0],
    ];
    const corners = xs.flatMap(x => ys.flatMap(y => zs.map(z => new THREE.Vector3(x, y, z))));
    const direction = new THREE.Vector3(-0.24, 0.34, 1).normalize();
    const target = new THREE.Vector3((from + to) / 2, 0, this.back / 2);
    const eye = this.camera.clone();
    let distance = 20;
    // What is near takes more room than what is far, so the middle and the distance are found step by step
    for (let i = 0; i < 12; i++) {
      eye.position.copy(target).addScaledVector(direction, distance);
      eye.lookAt(target);
      eye.updateMatrixWorld();
      const seen = new THREE.Box3().setFromPoints(corners.map(c => c.clone().project(eye)));
      const middle = seen.getCenter(new THREE.Vector3());
      const size = seen.getSize(new THREE.Vector3());
      const halfHeight = distance * Math.tan(THREE.MathUtils.degToRad(eye.fov / 2));
      target
        .addScaledVector(new THREE.Vector3().setFromMatrixColumn(eye.matrixWorld, 0), middle.x * halfHeight * eye.aspect)
        .addScaledVector(new THREE.Vector3().setFromMatrixColumn(eye.matrixWorld, 1), middle.y * halfHeight);
      distance *= Math.max(0.5, Math.min(2, Math.max(size.x / 1.88, size.y / 1.7)));
    }
    const position = target.clone().addScaledVector(direction, distance);
    const fog = this.scene.fog as THREE.Fog;
    fog.near = distance * 1.6;
    fog.far = distance * 5;
    if (isFlight) this.fly(target, position);
    else {
      this.controls.target.copy(target);
      this.camera.position.copy(position);
      this.controls.update();
      this.requestRender();
    }
  }

  private fly(target: THREE.Vector3, position: THREE.Vector3): void {
    if (this.isCalm) {
      this.controls.target.copy(target);
      this.camera.position.copy(position);
      this.controls.update();
      return;
    }
    this.flight = {
      from: [this.controls.target.clone(), this.camera.position.clone()],
      to: [target, position],
      start: performance.now(),
    };
    this.requestRender();
  }

  /** Only when something moves, so that an open page does not keep the computer busy */
  private requestRender(): void {
    if (!this.frame) this.frame = requestAnimationFrame(now => this.render(now));
  }

  private render(now: number): void {
    this.frame = 0;
    if (this.flight) {
      const { from, to, start } = this.flight;
      const t = Math.min(1, (now - start) / 600);
      const eased = 1 - (1 - t) ** 3;
      this.controls.target.lerpVectors(from[0], to[0], eased);
      this.camera.position.lerpVectors(from[1], to[1], eased);
      if (t === 1) this.flight = null;
      this.controls.update();
    }
    for (const { mesh, line, offset } of this.pulses) {
      mesh.position.copy(line.curve.getPointAt((now / 1800 + offset) % 1));
    }
    // The names of the lanes stay at the left edge of what can be seen
    const left = this.controls.target.x - this.visibleWidth() * 0.42;
    for (const label of this.labels) label.position.x = Math.max(-CARD.width * 0.75, left);
    this.renderer.render(this.scene, this.camera);
    if (this.flight || (this.pulses.length > 0 && !document.hidden)) this.requestRender();
  }

  private visibleWidth(): number {
    const distance = this.camera.position.distanceTo(this.controls.target);
    return 2 * distance * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect;
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.container;
    if (width === 0 || height === 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    // At once, because the canvas is empty after its size has changed
    cancelAnimationFrame(this.frame);
    this.render(performance.now());
  }

  private cardAt(event: PointerEvent): string | null {
    const box = this.renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      1 - ((event.clientY - box.top) / box.height) * 2
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(pointer, this.camera);
    const [hit] = ray.intersectObjects([...this.cards.values()].map(c => c.mesh), false);
    return hit ? (hit.object.userData.id as string) : null;
  }

  private addCard(item: TimelineItem, position: THREE.Vector3, resolution: number): void {
    const { element } = item;
    const texture = this.draw(CARD.width, CARD.height, resolution, (context, width, height) => {
      const isDark = element.type === 'actor';
      context.fillStyle = this.colors[element.type];
      context.fillRect(0, 0, width, height);
      context.fillStyle = isDark ? 'white' : this.colors.text;
      const pad = 14;
      context.font = `600 23.5px ${FONT}`;
      context.fillText(fit(context, `${SYMBOLS[element.type]} ${element.name}`, width - 2 * pad), pad, 33);
      context.globalAlpha = 0.25;
      context.fillRect(pad, 45, width - 2 * pad, 1.5);
      context.globalAlpha = 0.9;
      context.font = `400 19px ${FONT}`;
      getCardLines(element).forEach((line, i) =>
        context.fillText(fit(context, line, width - 2 * pad), pad, 70 + i * 25)
      );
      context.globalAlpha = 0.6;
      context.textAlign = 'right';
      context.font = `400 15px ${FONT}`;
      context.fillText(`@${element.tick}`, width - pad, height - 9);
    });
    const front = new THREE.MeshBasicMaterial({ map: texture, transparent: true });
    const side = new THREE.MeshBasicMaterial({
      color: new THREE.Color(this.colors[element.type]).multiplyScalar(0.62),
      transparent: true,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(CARD.width, CARD.height, CARD.depth), [
      side, side, side, side, front, side,
    ]);
    mesh.position.copy(position);
    mesh.userData.id = item.id;
    this.world.add(mesh);
    this.cards.set(item.id, { item, mesh, materials: [front, side] });
  }

  /** The floor under a lane, with its name */
  private addLane(name: string, type: Type, level: number, z: number): void {
    const width = this.length + CARD.width * 2.5;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(width, LANE_DEPTH * 0.86),
      new THREE.MeshBasicMaterial({
        color: this.colors[type],
        transparent: true,
        opacity: 0.13,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(this.length / 2, level - CARD.height / 2 - 0.02, z);
    this.world.add(floor);

    const size = { width: 4.5, height: 0.5 };
    const texture = this.draw(size.width, size.height, 120, context => {
      context.fillStyle = this.lineColors[type];
      context.font = `600 34px ${FONT}`;
      context.fillText(fit(context, name, 100 * size.width), 0, 37);
    });
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(size.width, size.height),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })
    );
    label.geometry.translate(size.width / 2, 0, 0);
    // Half lying, so that it belongs to the floor and can still be read
    label.rotation.x = -0.75;
    label.position.set(0, level - CARD.height / 2 + 0.14, z + LANE_DEPTH * 0.36);
    label.renderOrder = 1;
    this.world.add(label);
    this.labels.push(label);
  }

  /** Between the levels, around all cards (see routes.ts) */
  private addLines(connections: Connection[], positions: Map<string, THREE.Vector3>): void {
    const known = connections.filter(c => positions.has(c.from) && positions.has(c.to));
    const ways = known.map(c => ({ from: positions.get(c.from)!, to: positions.get(c.to)! }));
    const free = (LEVEL.right - CARD.height) / 2 - 0.1;
    const room = { ...CARD, gap: PLACE - CARD.width, spacing: 0.13, free };
    const routes = findRoutes(ways, ({ from, to }) => (from.y + to.y) / 2, room, TIP);
    known.forEach((connection, i) => this.addLine(connection, routes[i]));
  }

  private addLine(connection: Connection, route: Bend[]): void {
    const vector = ({ x, y, z }: Point) => new THREE.Vector3(x, y, z);
    const curve = new THREE.CurvePath<THREE.Vector3>();
    for (const [a, h1, h2, b] of route) {
      curve.add(new THREE.CubicBezierCurve3(vector(a), vector(h1), vector(h2), vector(b)));
    }
    const material = new THREE.MeshBasicMaterial({ color: this.lineColors[connection.type], transparent: true });
    const segments = Math.min(300, Math.ceil(curve.getLength() * 7));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, 0.032, 6), material);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, TIP, 10), material);
    const [, , before, end] = route.at(-1)!.map(vector);
    const direction = end.clone().sub(before).normalize();
    tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
    tip.position.copy(end).addScaledVector(direction, TIP / 2);
    this.world.add(tube, tip);
    this.lines.push({ connection, curve, materials: [material] });
  }

  /** @param paint Works with hundredths of the units of the scene, because letters are spaced badly below one pixel */
  private draw(
    width: number,
    height: number,
    resolution: number,
    paint: (context: CanvasRenderingContext2D, width: number, height: number) => void
  ): THREE.Texture {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * resolution);
    canvas.height = Math.round(height * resolution);
    const context = canvas.getContext('2d')!;
    context.scale(resolution / 100, resolution / 100);
    paint(context, 100 * width, 100 * height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    return texture;
  }

  private clear(): void {
    this.world.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      for (const material of [object.material].flat()) {
        material.map?.dispose();
        material.dispose();
      }
    });
    this.scene.remove(this.world);
    this.world = new THREE.Group();
    this.cards.clear();
    this.lines = [];
    this.labels = [];
    this.pulses = [];
  }
}

function setOpacity(materials: THREE.MeshBasicMaterial[], opacity: number): void {
  for (const material of materials) {
    material.opacity = opacity;
    // Otherwise something invisible would hide what is behind it
    material.depthWrite = opacity === 1;
  }
}

function fit(context: CanvasRenderingContext2D, text: string, width: number): string {
  if (context.measureText(text).width <= width) return text;
  let end = text.length;
  while (end > 1 && context.measureText(`${text.slice(0, end)}…`).width > width) end--;
  return `${text.slice(0, end)}…`;
}
