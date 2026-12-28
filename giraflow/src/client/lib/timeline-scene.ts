/**
 * The timeline in space. Loaded only when somebody opens it, because three.js is large
 *
 * Time runs to the right. The lanes are above each other as in the horizontal timeline: actors at the top, one lane for
 * each role, then commands and views, and events at the bottom, one lane for each system. Above it all stand the devices
 * with what the actors see.
 */

import * as THREE from 'three';
import { CSS3DObject, CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { getCardLines, getDetailLines } from './card-text';
import {
  buildColumns,
  type Connection,
  laneRow,
  type TimelineItem,
  type TimelineViewModel,
} from './models';
import { type Bend, findRoutes, type Point, type Way } from './routes';
import type { TimelineElement } from './types';
import { type Area, frameBox } from './framing';
import { FRESH_MS } from './fresh';
import { type Device, DEVICES } from './wireframes';

type Type = TimelineElement['type'];

type CardSize = { width: number; height: number; depth: number; lines: number };
const CARD: CardSize = { width: 3.1, height: 1.5, depth: 0.1, lines: 3 };
/** If only a few are shown, there is room for everything that is in them */
const LARGE_CARD: CardSize = { ...CARD, height: 2.75, lines: 8 };
/** Wide enough between the cards for lines to swing up and down */
const PLACE = 4.7;
/** The length of the arrows */
const TIP = 0.26;
/** How long the dot takes to the next step of the story */
export const GUIDE_MS = 900;
/** Between two lanes, for the lines */
const BETWEEN_LANES = 1.1;
/** Between two chapters */
const BETWEEN_CHAPTERS = 3.2;
/** Chapters as a lane: how high it is at least, and which part of the picture, so that it can be read from far away */
const CHAPTER_LANE = { height: 1.1, share: 0.05, above: 0.9 };
/** Of the floor that the cards of a lane stand on */
const LANE_DEPTH = 2;
/** Of the devices, in units of the scene. The height of the screen, and what is around it */
const BODY: Record<Device, { screen: number; edge: number; radius: number; foot: number }> = {
  phone: { screen: 4.4, edge: 0.09, radius: 0.26, foot: 0 },
  tablet: { screen: 4.2, edge: 0.16, radius: 0.18, foot: 0 },
  desktop: { screen: 2.2, edge: 0.1, radius: 0.08, foot: 0.75 },
};
const DEVICE_COLOR = '#1f2430';
/** From where the timeline can be seen with a tap. The first is where it begins */
const ANGLES = [
  new THREE.Vector3(-0.24, 0.34, 1).normalize(),
  new THREE.Vector3(0, 0.12, 1).normalize(),
  new THREE.Vector3(-0.6, 0.42, 0.8).normalize(),
];
/** Somebody can turn it a little, but always stays in front: from the end, a long timeline is only a heap, and from behind nothing can be read */
const TURN = { side: 0.7, above: 0.95, below: 1.6 };
/** Between the cards of the highest lane and the devices */
const ABOVE = 0.8;
const SYMBOLS: Record<Type, string> = { event: '●', state: '◆', command: '▶', actor: '○' };
const FONT = "'JetBrains Mono', monospace";
/** Text gets blurry with less, but large models need too much memory with more */
const pixelsPerUnit = (cards: number) => (cards > 400 ? 60 : cards > 150 ? 100 : 160);

interface Card {
  item: TimelineItem;
  mesh: THREE.Mesh;
  /** Where it belongs. It may still be on the way there */
  place: THREE.Vector3;
  materials: THREE.MeshBasicMaterial[];
}
interface Line {
  connection: Connection;
  curve: THREE.Curve<THREE.Vector3>;
  materials: THREE.MeshBasicMaterial[];
}

/** What an actor sees */
export interface Screen {
  /** Of the actor */
  id: string;
  device: Device;
  /** Shows the wireframe. As large as the screen of the device in CSS pixels */
  element: HTMLElement;
  /** The middle of what sends the command, in CSS pixels. Comes later, when the page has told it */
  button?: { x: number; y: number };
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
  /** The wireframes are real pages. They are behind the canvas, which has holes where the screens are */
  private readonly pages = new CSS3DRenderer();
  private readonly pageScene = new THREE.Scene();
  private world = new THREE.Group();
  private devices = new THREE.Group();
  private screens: { screen: Screen; id: string; body: THREE.Group; page: CSS3DObject; materials: THREE.MeshBasicMaterial[]; box: THREE.Box3; entrance: THREE.Vector3 }[] = [];
  private cards = new Map<string, Card>();
  private lines: Line[] = [];
  private lineGroup = new THREE.Group();
  private connections: Connection[] = [];
  private labels: THREE.Mesh[] = [];
  private length = 0;
  /** Where the floors are, from the left edge to the right one. One for each chapter */
  private chapterLane: { group: THREE.Group; bar: THREE.Mesh; label: THREE.Mesh; aspect: number; from: number; to: number; index: number }[] = [];
  private chapterNames: (string | null)[] = [];
  private rooms: { from: number; to: number }[] = [];
  /** Of the lowest lane. The highest is at 0 */
  private bottom = 0;
  /** With the devices */
  private card = CARD;
  private top = CARD.height / 2;
  private highlighted: { id: string | null; path: Path } = { id: null, path: { before: new Set(), after: new Set() } };
  /** Of all fingers that are on the screen */
  private readonly fingers = new Set<number>();
  private colors: Record<Type | 'text' | 'muted' | 'background', string>;
  private lineColors: Record<Type, string>;
  private flight: {
    from: THREE.Vector3[];
    to: THREE.Vector3[];
    start: number;
    duration: number;
  } | null = null;
  /** Runs along the arrow to the next step of the story */
  private guide: { mesh: THREE.Mesh; curve: THREE.Curve<THREE.Vector3>; start: number } | null = null;
  private pulses: { mesh: THREE.Mesh; line: Line; offset: number }[] = [];
  private gliding: { mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3 }[] = [];
  private glideStart = 0;
  /** New cards, which grow one after the other */
  private arriving: string[] = [];
  private isTelling = false;
  private brightUntil = new Map<string, number>();
  private halos: { mesh: THREE.Mesh; material: THREE.MeshBasicMaterial; card: THREE.Mesh; until: number }[] = [];
  private frame = 0;
  private redraw: ReturnType<typeof setTimeout> | undefined;
  private readonly isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  private get laneHeight(): number {
    return this.card.height + BETWEEN_LANES;
  }

  /** @param onSelect With null if the click was next to all cards */
  constructor(
    private readonly container: HTMLElement,
    private readonly onSelect: (id: string | null) => void,
    /** The lines are new. What is bright has to be said again */
    private readonly onRedraw: () => void,
    /** From far away, only this says what a card is */
    private readonly onHover: (id: string | null, x: number, y: number) => void,
    private readonly onMove: () => void,
    private readonly onChapter?: (index: number) => void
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
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    // Nothing in the pages can be clicked, and the keyboard does not go there
    this.pages.domElement.inert = true;
    Object.assign(this.pages.domElement.style, { position: 'absolute', inset: '0' });
    Object.assign(this.renderer.domElement.style, { position: 'absolute', inset: '0' });
    container.append(this.pages.domElement, this.renderer.domElement);
    this.scene.fog = new THREE.Fog(this.colors.background, 40, 120);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    // Along the timeline is what is needed most, so that is the simple way to drag
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    // Two fingers never do exactly one thing, so turning while zooming would only be confusing
    this.controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
    this.controls.zoomToCursor = true;
    this.controls.zoomSpeed = 2.2;
    this.controls.minDistance = 4;
    this.controls.minAzimuthAngle = -TURN.side;
    this.controls.maxAzimuthAngle = TURN.side;
    this.controls.minPolarAngle = TURN.above;
    this.controls.maxPolarAngle = TURN.below;
    this.controls.addEventListener('change', () => {
      // The story looks above the timeline
      if (!this.flight && !this.isTelling) this.stayNear();
      this.onMove();
      this.requestRender();
    });
    this.controls.addEventListener('start', () => (this.flight = null));

    const canvas = this.renderer.domElement;
    let down = { x: 0, y: 0, time: 0 };
    /** Only one finger from the beginning to the end. The last one of two that zoomed is no tap */
    let isSingle = false;
    canvas.addEventListener('pointerdown', e => {
      isSingle = this.fingers.size === 0;
      this.fingers.add(e.pointerId);
      down = { x: e.clientX, y: e.clientY, time: e.timeStamp };
    });
    const lift = (e: PointerEvent) => this.fingers.delete(e.pointerId);
    canvas.addEventListener('pointercancel', lift);
    canvas.addEventListener('pointerleave', () => this.onHover(null, 0, 0));
    canvas.addEventListener('pointerup', e => {
      lift(e);
      // A finger is never quite still, and whoever holds it down for long did not mean to tap
      const isTouch = e.pointerType === 'touch';
      const isDrag = Math.hypot(e.clientX - down.x, e.clientY - down.y) > (isTouch ? 14 : 5);
      const isLong = isTouch && e.timeStamp - down.time > 600;
      if (!isSingle || isDrag || isLong || e.button !== 0) return;
      const id = this.cardAt(e, isTouch ? 14 : 0);
      const chapter = id ? null : this.chapterAt(e);
      if (chapter !== null) this.onChapter?.(chapter);
      else this.onSelect(id);
    });
    canvas.addEventListener('pointermove', e => {
      if (e.buttons !== 0 || e.pointerType !== 'mouse') return;
      const id = this.cardAt(e);
      canvas.style.cursor = id ? 'pointer' : 'grab';
      this.onHover(id, e.offsetX, e.offsetY);
    });
    this.sizes = new ResizeObserver(() => this.resize());
    this.sizes.observe(container);
    this.resize();
  }

  /**
   * Call again when the model has changed. The camera stays where it is, and cards that were there before glide to their
   * new places.
   */
  show(
    { items, chapters, laneConfig }: TimelineViewModel,
    connections: Connection[],
    isLarge: boolean,
    arriving: string[]
  ): void {
    const before = new Map([...this.cards].map(([id, { mesh }]) => [id, mesh.position.clone()]));
    // What is marked as new may be there since the change before
    this.arriving = this.isCalm ? [] : arriving.filter(id => !before.has(id));
    this.clear();
    this.card = isLarge ? LARGE_CARD : CARD;
    const { eventSystems, actorRoles } = laneConfig;
    const positions = new Map<string, THREE.Vector3>();
    const columns = buildColumns(items);
    const firstOfChapter = new Set(chapters.map(part => part.items[0].id));
    const edge = CARD.width * 0.75;
    let gaps = -1;
    this.rooms = [];
    for (const { start, width, items: column } of columns) {
      const isNew = this.rooms.length === 0 || column.some(item => firstOfChapter.has(item.id));
      if (isNew) gaps++;
      const left = start * PLACE + gaps * BETWEEN_CHAPTERS;
      const right = left + (width - 1) * PLACE + edge;
      if (isNew) this.rooms.push({ from: left - edge, to: right });
      else this.rooms.at(-1)!.to = right;
      for (const item of column) {
        const y = -laneRow(item, laneConfig) * this.laneHeight;
        const position = new THREE.Vector3(left + item.place * PLACE, y, 0);
        positions.set(item.id, position);
        this.addCard(item, position, pixelsPerUnit(items.length));
      }
    }
    if (this.rooms.length === 0) this.rooms.push({ from: -edge, to: edge });
    this.length = this.rooms.at(-1)!.to - edge;

    this.bottom = -(actorRoles.length + eventSystems.length) * this.laneHeight;
    actorRoles.forEach((role, i) => this.addLane(role || 'Actors', 'actor', i));
    this.addLane('Commands and views', 'command', actorRoles.length);
    eventSystems.forEach((system, i) => this.addLane(system || 'Events', 'event', actorRoles.length + 1 + i));
    this.chapterNames = chapters.map(part => part.chapter?.name ?? null);
    if (this.onChapter) this.addChapterLane();
    this.connections = connections;
    this.addLines();
    this.scene.add(this.world);
    this.glide(before);
    this.requestRender();
  }

  private glide(before: Map<string, THREE.Vector3>): void {
    this.gliding = [];
    if (this.isCalm) return;
    for (const [id, { mesh }] of this.cards) {
      const from = before.get(id);
      if (from && from.distanceTo(mesh.position) > 0.01) {
        this.gliding.push({ mesh, from, to: mesh.position.clone() });
      }
    }
    this.glideStart = performance.now();
  }

  /** Cards that somebody else has just changed */
  mark(fresh: ReadonlyMap<string, unknown>): void {
    for (const id of this.brightUntil.keys()) if (!fresh.has(id)) this.brightUntil.delete(id);
    for (const { mesh, material } of this.halos) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      material.dispose();
    }
    this.halos = [];
    for (const id of fresh.keys()) {
      const card = this.cards.get(id)?.mesh;
      if (!card) continue;
      const material = new THREE.MeshBasicMaterial({ color: '#ffc21a', transparent: true, depthWrite: false });
      const outline = rounded(this.card.width + 0.36, this.card.height + 0.36, 0.2);
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(outline), material);
      this.world.add(mesh);
      // It does not start again when the model is read again
      const until = this.brightUntil.get(id) ?? performance.now() + FRESH_MS;
      this.brightUntil.set(id, until);
      this.halos.push({ mesh, material, card, until });
    }
    this.requestRender();
  }

  /** So that all of them can be seen */
  flyToAll(ids: string[]): void {
    const places = ids.flatMap(id => this.cards.get(id)?.place.x ?? []);
    if (places.length === 0) return;
    // With what is around them
    this.look(Math.max(0, Math.min(...places) - PLACE), Math.min(this.length, Math.max(...places) + PLACE), true);
  }

  /** What the actors see, on devices above their cards. If somebody sees several, they stand behind each other */
  showScreens(screens: Screen[]): void {
    free(this.devices);
    this.scene.remove(this.devices);
    this.devices = new THREE.Group();
    this.pageScene.clear();
    this.screens = [];
    this.top = this.card.height / 2;
    const perActor = new Map<string, number>();
    for (const screen of screens) {
      const card = this.cards.get(screen.id)?.place;
      if (!card) continue;
      const nth = perActor.get(screen.id) ?? 0;
      perActor.set(screen.id, nth + 1);
      this.addDevice(screen, card, nth);
    }
    this.scene.add(this.devices);
    this.addLines();
    this.highlight(this.highlighted.id, this.highlighted.path);
  }

  /** The page has told where its button is */
  placeButton(element: HTMLElement, button: { x: number; y: number }): void {
    const known = this.screens.find(s => s.screen.element === element)?.screen;
    if (!known || (known.button?.x === button.x && known.button.y === button.y)) return;
    known.button = button;
    // Several pages tell it at about the same time
    clearTimeout(this.redraw);
    this.redraw = setTimeout(() => {
      this.addLines();
      this.onRedraw();
    }, 60);
  }

  private addDevice(shown: Screen, card: THREE.Vector3, nth: number): void {
    const { id, device, element } = shown;
    const pixels = DEVICES[device];
    const { screen, edge, radius, foot } = BODY[device];
    const width = (screen * pixels.width) / pixels.height;
    const depth = 0.1;
    const body = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({ color: DEVICE_COLOR, transparent: true });
    const side = new THREE.MeshBasicMaterial({ color: '#4a5163', transparent: true });
    const add = (geometry: THREE.BufferGeometry, materials: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => {
      const mesh = new THREE.Mesh(geometry, materials);
      mesh.position.set(x, y, z);
      mesh.userData.id = id;
      body.add(mesh);
      return mesh;
    };
    const outline = rounded(width + 2 * edge, screen + 2 * edge, radius);
    add(new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false, curveSegments: 10 }), [material, side], 0, 0, -depth);
    // Nothing is drawn here, not even the background, so the page behind the canvas can be seen
    // The offset keeps it in front of the body also from far away
    const hole = new THREE.MeshBasicMaterial({
      color: 0,
      opacity: 0,
      blending: THREE.NoBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -8,
    });
    add(new THREE.ShapeGeometry(rounded(width, screen, Math.max(0.01, radius - edge)), 10), hole, 0, 0, 0.004);
    if (device === 'phone') {
      const island = material.clone();
      Object.assign(island, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -16 });
      add(new THREE.ShapeGeometry(rounded(0.5, 0.13, 0.065)), island, 0, screen / 2 - 0.13, 0.008);
    }
    if (device === 'tablet') add(new THREE.CircleGeometry(0.025, 16), side, 0, (screen + edge) / 2, 0.004);
    if (device === 'desktop') {
      add(new THREE.BoxGeometry(0.5, foot, 0.06), side, 0, -(screen + foot) / 2 - edge, -depth);
      add(new THREE.BoxGeometry(1.5, 0.06, 0.8), material, 0, -screen / 2 - edge - foot, 0);
    }

    const floor = this.card.height / 2 + ABOVE;
    body.position.set(card.x + nth * 0.7, floor + foot + edge + screen / 2 + nth * 0.35, -nth * 1.2);
    this.devices.add(body);

    if (nth === 0) {
      // Which card it belongs to, also if that is in a lower lane
      const from = card.y + this.card.height / 2;
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.03, floor - from, 0.01), side);
      stem.position.set(card.x, (floor + from) / 2, -CARD.depth);
      this.devices.add(stem);
    }

    Object.assign(element.style, { width: `${pixels.width}px`, height: `${pixels.height}px`, overflow: 'hidden' });
    element.style.borderRadius = `${((radius - edge) / screen) * pixels.height}px`;
    const page = new CSS3DObject(element);
    page.scale.setScalar(screen / pixels.height);
    page.position.copy(body.position);
    this.pageScene.add(page);
    const box = new THREE.Box3().setFromObject(body);
    this.top = Math.max(this.top, box.max.y);
    const entrance = body.position.clone().add(new THREE.Vector3(-width / 2 - edge - TIP, 0, 0));
    this.screens.push({ screen: shown, id, body, page, materials: [material, side], box, entrance });
  }

  /** The selected card and its path stay bright, everything else steps back */
  highlight(id: string | null, path: Path): void {
    this.highlighted = { id, path };
    const isIn = (other: string) => id === null || other === id || path.before.has(other) || path.after.has(other);
    for (const [other, { materials, mesh }] of this.cards) {
      setOpacity(materials, isIn(other) ? 1 : 0.18);
      mesh.scale.setScalar(other === id ? 1.12 : 1);
    }
    for (const { id: other, materials, page } of this.screens) {
      setOpacity(materials, isIn(other) ? 1 : 0.18);
      page.element.style.opacity = isIn(other) ? '1' : '0.18';
    }
    this.pulses.forEach(({ mesh }) => mesh.removeFromParent());
    this.pulses = [];
    for (const line of this.lines) {
      const { from, to } = line.connection;
      const isBefore = (to === id || path.before.has(to)) && path.before.has(from);
      const isAfter = (from === id || path.after.has(from)) && path.after.has(to);
      const isOnPath = isBefore || isAfter;
      setOpacity(line.materials, id === null ? 0.55 : isOnPath ? 1 : 0.06);
      if (id === null || !isOnPath || this.isCalm) continue;
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 12, 8),
        new THREE.MeshBasicMaterial({ color: line.materials[0].color })
      );
      this.lineGroup.add(mesh);
      this.pulses.push({ mesh, line, offset: this.pulses.length * 0.13 });
    }
    this.requestRender();
  }

  /**
   * One step of the story. The whole timeline stays in sight at the bottom, because the step itself is shown large above
   * @param along From where a dot runs along the arrow. Null if there was no step before
   */
  tell(id: string, sources: string[], along: string | null): void {
    this.highlighted = { id, path: { before: new Set(sources), after: new Set() } };
    const opacityOf = (other: string) => (other === id || sources.includes(other) ? 1 : 0.45);
    for (const [other, { materials, mesh }] of this.cards) {
      setOpacity(materials, opacityOf(other));
      mesh.scale.setScalar(other === id ? 1.3 : 1);
    }
    for (const { id: other, materials, page } of this.screens) {
      setOpacity(materials, opacityOf(other));
      page.element.style.opacity = String(opacityOf(other));
    }
    this.pulses.forEach(({ mesh }) => mesh.removeFromParent());
    this.pulses = [];
    for (const { connection, materials } of this.lines) {
      setOpacity(materials, connection.to === id && sources.includes(connection.from) ? 1 : 0.2);
    }
    this.guide?.mesh.removeFromParent();
    this.guide = null;
    const line = this.lines.find(l => l.connection.from === along && l.connection.to === id);
    if (line && !this.isCalm) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 20, 14),
        new THREE.MeshBasicMaterial({ color: line.materials[0].color })
      );
      this.scene.add(mesh);
      this.guide = { mesh, curve: line.curve, start: performance.now() };
    }
    this.requestRender();
  }

  /** Makes room for the story above the timeline. A long one goes along with the step that is told */
  makeRoom(id: string): void {
    const card = this.cards.get(id);
    if (!card) return;
    // As many places as can still be told apart
    const window = Math.max(6, Math.round(this.camera.aspect * 13)) * PLACE;
    const from = Math.max(0, Math.min(this.length - window, card.place.x - window / 2));
    const to = Math.min(this.length, from + window);
    const { target, position } = this.frameOf(from, to, { x: [-0.95, 0.95], y: [-0.66, -0.26] });
    this.controls.maxDistance = Infinity;
    this.isTelling = true;
    const [goal] = this.flight?.to ?? [this.controls.target];
    if (goal.distanceTo(target) > 0.1) this.fly(target, position);
  }

  /** Where a card, or the device above it, is in the picture. In pixels */
  placeOf(id: string): { x: number; y: number; width: number; height: number } | null {
    const card = this.cards.get(id);
    if (!card) return null;
    const box = this.screens.find(s => s.id === id)?.box.clone();
    const size = new THREE.Vector3(this.card.width, this.card.height, 0);
    const seen = box ?? new THREE.Box3().setFromCenterAndSize(card.place, size);
    // Where the camera will be, if it is on the way
    const eye = this.camera.clone();
    if (this.flight) {
      eye.position.copy(this.flight.to[1]);
      eye.lookAt(this.flight.to[0]);
    }
    eye.updateMatrixWorld();
    const { clientWidth, clientHeight } = this.container;
    const points = [seen.min, seen.max].map(corner => corner.clone().project(eye));
    const [x1, x2] = points.map(({ x }) => ((x + 1) / 2) * clientWidth).sort((a, b) => a - b);
    const [y1, y2] = points.map(({ y }) => ((1 - y) / 2) * clientHeight).sort((a, b) => a - b);
    return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
  }

  /** Where the chapters begin and end in the picture, in pixels from the left */
  get chapterSpans(): { from: number; to: number }[] {
    this.camera.updateMatrixWorld();
    const across = (x: number) => {
      const point = new THREE.Vector3(x, 0, 0);
      // What is behind the camera has no place in the picture
      if (point.clone().applyMatrix4(this.camera.matrixWorldInverse).z > -this.camera.near) {
        return x > this.controls.target.x ? Infinity : -Infinity;
      }
      return ((point.project(this.camera).x + 1) / 2) * this.container.clientWidth;
    };
    return this.rooms.map(({ from, to }) => ({ from: across(from), to: across(to) }));
  }

  flyToChapter(index: number): void {
    const { from, to } = this.rooms[index];
    this.look(from + CARD.width * 0.75, to - CARD.width * 0.75, true);
  }

  /** Brings a card to the middle. Turns nobody around who has turned the view */
  flyTo(id: string): void {
    const card = this.cards.get(id);
    if (!card) return;
    this.isTelling = false;
    const box = new THREE.Box3().setFromCenterAndSize(card.place, new THREE.Vector3(this.card.width, this.card.height, 0));
    for (const screen of this.screens) if (screen.id === id) box.union(screen.box);
    const target = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).multiplyScalar(1.25);
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const needed = Math.max(size.y, size.x / this.camera.aspect) / 2 / halfHeight;
    const offset = this.camera.position.clone().sub(this.controls.target);
    offset.setLength(Math.max(needed, Math.min(offset.length(), 24)));
    this.fly(target, target.clone().add(offset));
  }

  /** The beginning, from a little above and from the left, so that the levels and lanes can be seen */
  start(): void {
    // On a phone fewer, so that they can be read
    const places = Math.max(1, Math.min(5, Math.round(this.camera.aspect * 3)));
    this.look(0, Math.min(this.length, places * PLACE), false);
  }

  /** Everything */
  overview(): void {
    this.look(0, this.length, true);
  }

  /** @param x, y How far a finger or a mouse has moved, in pixels */
  turn(x: number, y: number): void {
    const { target } = this.controls;
    const round = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(target));
    round.theta = THREE.MathUtils.clamp(round.theta - x * 0.012, -TURN.side, TURN.side);
    round.phi = THREE.MathUtils.clamp(round.phi - y * 0.012, TURN.above, TURN.below);
    this.flight = null;
    this.camera.position.setFromSpherical(round).add(target);
    this.controls.update();
    this.requestRender();
  }

  /** From the side, straight from the front, along the timeline, and again */
  nextAngle(): void {
    const now = this.angle.clone().normalize();
    const nearest = ANGLES.reduce((best, angle, i) => (now.distanceTo(angle) < now.distanceTo(ANGLES[best]) ? i : best), 0);
    const isThere = now.distanceTo(ANGLES[nearest]) < 0.05;
    const next = ANGLES[isThere ? (nearest + 1) % ANGLES.length : 0];
    const { target } = this.controls;
    const distance = this.camera.position.distanceTo(target);
    this.fly(target.clone(), target.clone().addScaledVector(next, distance));
  }

  /** From where somebody looks */
  private get angle(): THREE.Vector3 {
    const offset = this.camera.position.clone().sub(this.controls.target);
    return offset.lengthSq() > 0.01 ? offset : ANGLES[0].clone();
  }

  zoom(factor: number): void {
    // From where the view is going, so that every one of several quick clicks counts
    const [target, position] = this.flight?.to ?? [this.controls.target, this.camera.position];
    const offset = position.clone().sub(target).multiplyScalar(factor);
    offset.clampLength(this.controls.minDistance, this.controls.maxDistance);
    this.fly(target.clone(), target.clone().add(offset));
  }

  dispose(): void {
    clearTimeout(this.redraw);
    cancelAnimationFrame(this.frame);
    this.sizes.disconnect();
    this.controls.dispose();
    this.clear();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.pages.domElement.remove();
  }

  /** Where to look from to see a part of the timeline, as near as possible, from the side that somebody has chosen */
  private frameOf(from: number, to: number, area?: Area) {
    const box = new THREE.Box3(
      new THREE.Vector3(from - this.card.width / 2, this.bottom - this.card.height / 2, -LANE_DEPTH / 2),
      new THREE.Vector3(to + this.card.width / 2, this.top + (this.chapterLane.length > 0 ? CHAPTER_LANE.above + Math.max(CHAPTER_LANE.height, (to - from) * 0.03) : 0), LANE_DEPTH / 2)
    );
    return frameBox(box, this.angle, this.camera.fov, this.camera.aspect, area);
  }

  private look(from: number, to: number, isFlight: boolean): void {
    this.isTelling = false;
    const { target, position } = this.frameOf(from, to);
    this.controls.maxDistance = this.frameOf(0, this.length).distance * 1.3;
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
      duration: 600,
    };
    this.requestRender();
  }

  /** Whoever moves or zooms too far would see nothing any more */
  private stayNear(): void {
    const { target } = this.controls;
    const inside = target.clone().clamp(
      new THREE.Vector3(-CARD.width, this.bottom - this.card.height, -LANE_DEPTH),
      new THREE.Vector3(this.length + CARD.width, this.top, LANE_DEPTH)
    );
    this.camera.position.add(inside).sub(target);
    target.copy(inside);
  }

  /** Only when something moves, so that an open page does not keep the computer busy */
  private requestRender(): void {
    if (!this.frame) this.frame = requestAnimationFrame(now => this.render(now));
  }

  private render(now: number): void {
    this.frame = 0;
    if (this.flight) {
      const { from, to, start, duration } = this.flight;
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      const eased = 1 - (1 - t) ** 3;
      this.controls.target.lerpVectors(from[0], to[0], eased);
      this.camera.position.lerpVectors(from[1], to[1], eased);
      if (t === 1) this.flight = null;
      this.controls.update();
    }
    if (this.guide) {
      const t = Math.min(1, Math.max(0, now - this.guide.start) / GUIDE_MS);
      this.guide.mesh.position.copy(this.guide.curve.getPointAt(t * t * (3 - 2 * t)));
      if (t === 1) {
        this.guide.mesh.removeFromParent();
        this.guide = null;
      }
    }
    if (this.gliding.length > 0) {
      const t = Math.min(1, (now - this.glideStart) / 700);
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
      for (const { mesh, from, to } of this.gliding) mesh.position.lerpVectors(from, to, eased);
      if (t === 1) this.gliding = [];
    }
    if (this.arriving.length > 0) {
      // All within two seconds, however many there are
      const pause = Math.min(120, 2000 / this.arriving.length);
      let isDone = true;
      this.arriving.forEach((id, i) => {
        const t = Math.max(0.001, Math.min(1, (now - this.glideStart - i * pause) / 350));
        this.cards.get(id)?.mesh.scale.setScalar(1 - (1 - t) ** 3);
        if (t < 1) isDone = false;
      });
      if (isDone) this.arriving = [];
    }
    for (const { mesh, material, card, until } of this.halos) {
      mesh.position.copy(card.position).setZ(card.position.z - 0.08);
      mesh.scale.copy(card.scale);
      material.opacity = Math.max(0, Math.min(1, (until - performance.now()) / 5000)) * 0.95;
    }
    // Lines and devices belong to the new places
    const isSettled = this.gliding.length === 0 && this.arriving.length === 0;
    this.lineGroup.visible = this.devices.visible = this.pageScene.visible = isSettled;
    this.pages.domElement.style.visibility = isSettled ? 'visible' : 'hidden';
    for (const { mesh, line, offset } of this.pulses) {
      mesh.position.copy(line.curve.getPointAt((now / 1800 + offset) % 1));
    }
    // The names of the lanes stay at the left edge of what can be seen
    const { x, z } = this.angle.normalize();
    // Whoever looks along the timeline sees its beginning anyway
    const left = Math.abs(z) > Math.abs(x) ? this.controls.target.x - this.visibleWidth() * 0.42 : -Infinity;
    for (const label of this.labels) label.position.x = Math.max(-CARD.width * 0.75, left);
    this.placeChapterLane();
    // Depth is more exact if the range is not larger than necessary
    const distance = Math.max(1, this.camera.position.distanceTo(this.controls.target)); // 0 at the very first
    // What is much farther away than what somebody looks at fades
    const fog = this.scene.fog as THREE.Fog;
    fog.near = distance * 1.6;
    fog.far = distance * 5;
    this.camera.near = distance / 30;
    this.camera.far = distance * 20;
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
    this.pages.render(this.pageScene, this.camera);
    const isBright = this.halos.some(({ until }) => until > performance.now());
    if (this.flight || this.guide || !isSettled || isBright || (this.pulses.length > 0 && !document.hidden)) this.requestRender();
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
    this.pages.setSize(width, height);
    // At once, because the canvas is empty after its size has changed
    cancelAnimationFrame(this.frame);
    this.render(performance.now());
    this.onMove();
  }

  /** @param reach How many pixels beside a card still count, because a finger is not as exact as a mouse */
  private cardAt(event: { clientX: number; clientY: number }, reach = 0): string | null {
    const box = this.renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      1 - ((event.clientY - box.top) / box.height) * 2
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(pointer, this.camera);
    const [hit] = ray.intersectObjects([...[...this.cards.values()].map(c => c.mesh), ...this.screens.map(s => s.body)]);
    if (hit) return hit.object.userData.id as string;
    if (reach === 0) return null;
    for (const [x, y] of [[reach, 0], [-reach, 0], [0, reach], [0, -reach]]) {
      const near = this.cardAt({ clientX: event.clientX + x, clientY: event.clientY + y });
      if (near) return near;
    }
    return null;
  }

  private addCard(item: TimelineItem, position: THREE.Vector3, resolution: number): void {
    const { element } = item;
    const texture = this.draw(CARD.width, this.card.height, resolution, (context, width, height) => {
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
      const lines = this.card === CARD ? getCardLines(element) : getDetailLines(element, this.card.lines);
      lines.forEach((line, i) =>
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
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(CARD.width, this.card.height, CARD.depth), [
      // Behind it the same, so that it can be read from there too
      side, side, side, side, front, front,
    ]);
    mesh.position.copy(position);
    mesh.userData.id = item.id;
    this.world.add(mesh);
    this.cards.set(item.id, { item, mesh, place: position, materials: [front, side] });
  }

  /** The names of the chapters above everything, each as long as its chapter */
  private addChapterLane(): void {
    this.chapterLane = [];
    this.chapterNames.forEach((name, index) => {
      if (name === null) return;
      const { from, to } = this.rooms[index];
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(to - from, 1, LANE_DEPTH),
        new THREE.MeshBasicMaterial({ color: this.chapterColor, transparent: true, opacity: 0.94 })
      );
      bar.position.x = (from + to) / 2;
      bar.userData.chapter = index;
      const text = `${index + 1}  ${name}`;
      const aspect = Math.max(2, text.length * 0.62 + 0.8);
      const texture = this.draw(aspect, 1, 64, (context, width, height) => {
        context.fillStyle = 'white';
        context.font = `600 38px ${FONT}`;
        context.textBaseline = 'middle';
        context.textAlign = 'center';
        context.fillText(text, width / 2, height / 2 + 2);
      });
      const label = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })
      );
      label.renderOrder = 2;
      const group = new THREE.Group();
      group.add(bar, label);
      this.world.add(group);
      this.chapterLane.push({ group, bar, label, aspect, from, to, index });
    });
  }

  private placeChapterLane(): void {
    const seen = this.visibleWidth();
    const height = Math.max(CHAPTER_LANE.height, (seen / this.camera.aspect) * CHAPTER_LANE.share);
    const { x } = this.controls.target;
    for (const { group, bar, label, aspect, from, to } of this.chapterLane) {
      group.position.y = this.top + CHAPTER_LANE.above + height / 2;
      bar.scale.y = height;
      // The name stays in the part that can be seen
      const left = Math.max(from, Math.min(to, x - seen * 0.46));
      const right = Math.min(to, Math.max(from, x + seen * 0.46));
      const size = Math.min(height, (right - left) / aspect);
      label.visible = size > height * 0.3;
      label.scale.set(size * aspect, size, 1);
      label.position.set((left + right) / 2, 0, LANE_DEPTH / 2 + 0.03);
    }
  }

  private chapterAt(event: { clientX: number; clientY: number }): number | null {
    const box = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(
      new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2),
      this.camera
    );
    const [hit] = ray.intersectObjects(this.chapterLane.map(({ bar }) => bar));
    return hit ? (hit.object.userData.chapter as number) : null;
  }

  private get chapterColor(): string {
    return getComputedStyle(document.documentElement).getPropertyValue('--color-chapter').trim();
  }

  /** The floors under a lane, one for each chapter, with its name */
  private addLane(name: string, type: Type, row: number): void {
    const floorY = -row * this.laneHeight - this.card.height / 2;
    const middle = floorY - 0.02 + this.laneHeight / 2;
    const surface = (opacity: number) =>
      new THREE.MeshBasicMaterial({
        color: this.colors[type],
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
    for (const { from, to } of this.rooms) {
      const width = to - from;
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, LANE_DEPTH), surface(0.16));
      floor.rotation.x = -Math.PI / 2;
      floor.position.set((from + to) / 2, floorY - 0.02, 0);

      // A frame of soft lines around the room that the lane has, and a wall behind it
      const room = new THREE.BoxGeometry(width, this.laneHeight, LANE_DEPTH);
      const frame = new THREE.LineSegments(
        new THREE.EdgesGeometry(room),
        new THREE.LineBasicMaterial({ color: this.lineColors[type], transparent: true, opacity: 0.32, depthWrite: false })
      );
      room.dispose();
      frame.position.set((from + to) / 2, middle, 0);
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(width, this.laneHeight), surface(0.05));
      wall.position.set((from + to) / 2, middle, -LANE_DEPTH / 2);
      this.world.add(floor, wall, frame);
    }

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
    label.position.set(0, floorY + 0.14, LANE_DEPTH * 0.52);
    label.renderOrder = 1;
    // The same for whoever looks from behind
    const behind = new THREE.Mesh(new THREE.PlaneGeometry(size.width, size.height), label.material);
    behind.geometry.translate(-size.width / 2, 0, 0);
    behind.rotation.set(-0.75, Math.PI, 0, 'YXZ');
    behind.position.set(0, floorY + 0.14, -LANE_DEPTH * 0.36);
    behind.renderOrder = 1;
    this.world.add(label, behind);
    this.labels.push(label, behind);
  }

  /** Between the lanes, around all cards (see routes.ts) */
  private addLines(): void {
    free(this.lineGroup);
    this.scene.remove(this.lineGroup);
    this.lineGroup = new THREE.Group();
    this.lines = [];
    const known = this.connections.filter(c => this.cards.has(c.from) && this.cards.has(c.to));
    const placeOf = (id: string) => this.cards.get(id)!.place;
    const screenOf = (id: string) => this.screens.find(s => s.id === id);
    const ways = known.map(({ from, to }): Way => {
      // What somebody sees leads to the screen, and what they do starts at the button
      const button = this.screens.find(s => s.id === from && s.screen.button);
      return {
        from: placeOf(from),
        to: placeOf(to),
        start: button && pointOn(button.body.position, button.screen),
        end: screenOf(to)?.entrance,
      };
    });
    const clearance = (this.laneHeight - this.card.height) / 2 - 0.1;
    // Along the border of the lane that a line leads to, on the side where it comes from
    const border = ({ from, to }: Way) => to.y + (Math.sign(from.y - to.y) * this.laneHeight) / 2;
    const room = { ...this.card, gap: PLACE - CARD.width, spacing: 0.13, free: clearance };
    const routes = findRoutes(ways, border, room, TIP);
    // From a button in the colour that marks it
    known.forEach((connection, i) => this.addLine(connection, routes[i], ways[i].start ? 'command' : connection.type));
    this.scene.add(this.lineGroup);
  }

  private addLine(connection: Connection, route: Bend[], color: Type): void {
    const vector = ({ x, y, z }: Point) => new THREE.Vector3(x, y, z);
    const curve = new THREE.CurvePath<THREE.Vector3>();
    for (const [a, h1, h2, b] of route) {
      curve.add(new THREE.CubicBezierCurve3(vector(a), vector(h1), vector(h2), vector(b)));
    }
    const material = new THREE.MeshBasicMaterial({ color: this.lineColors[color], transparent: true });
    const segments = Math.min(300, Math.ceil(curve.getLength() * 7));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, 0.032, 6), material);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, TIP, 10), material);
    const [, , before, end] = route.at(-1)!.map(vector);
    const direction = end.clone().sub(before).normalize();
    tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
    tip.position.copy(end).addScaledVector(direction, TIP / 2);
    this.lineGroup.add(tube, tip);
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
    this.connections = [];
    this.halos = [];
    free(this.world);
    this.scene.remove(this.world);
    this.world = new THREE.Group();
    this.cards.clear();
    this.showScreens([]);
    this.labels = [];
    this.chapterLane = [];
    this.pulses = [];
  }
}

function free(group: THREE.Group): void {
  group.traverse(object => {
    if (!(object instanceof THREE.Mesh || object instanceof THREE.LineSegments)) return;
    object.geometry.dispose();
    for (const material of [object.material].flat()) {
      material.map?.dispose();
      material.dispose();
    }
  });
}

/** Where something on the screen of a device is in space */
function pointOn(device: THREE.Vector3, { device: kind, button }: Screen): THREE.Vector3 {
  const { width, height } = DEVICES[kind];
  const scale = BODY[kind].screen / height;
  return new THREE.Vector3((button!.x - width / 2) * scale, (height / 2 - button!.y) * scale, 0.02).add(device);
}

/** Around the origin */
function rounded(width: number, height: number, radius: number): THREE.Shape {
  const [x, y] = [width / 2, height / 2];
  const shape = new THREE.Shape();
  shape.moveTo(-x + radius, -y);
  shape.lineTo(x - radius, -y).absarc(x - radius, -y + radius, radius, -Math.PI / 2, 0, false);
  shape.lineTo(x, y - radius).absarc(x - radius, y - radius, radius, 0, Math.PI / 2, false);
  shape.lineTo(-x + radius, y).absarc(-x + radius, y - radius, radius, Math.PI / 2, Math.PI, false);
  shape.lineTo(-x, -y + radius).absarc(-x + radius, -y + radius, radius, Math.PI, 1.5 * Math.PI, false);
  return shape;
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
