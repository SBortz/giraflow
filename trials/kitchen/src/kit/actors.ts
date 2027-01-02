/** The actors of the model, each at their place with their screen. They look only at their own views and use their own pages */
import { Group, Mesh, MeshBasicMaterial, SphereGeometry, type Object3D } from 'three';
import options from '../place';
import { states, type Happened } from './app';
import { Device } from './device';
import { steps, viewsOf, wireframeOf, type Data, type Step } from './model';
import { Person, type Look, type Spot } from './person';
import type { ActorOptions } from './place';
import { BACK, buildRoom, paint, scene } from './room';
import { Screen } from './screen';
import { box, disc, move, sign, turned, type Point } from './shapes';
import { clock, tween, until, wait } from './time';

const looks: Look[] = [
  { skin: '#f0c6a0', hair: '#5a3a26', shirt: '#6a8fc4', trousers: '#3d4a63' }, { skin: '#8d5a3b', hair: '#241a16', shirt: '#f4ead9', trousers: '#39424e', cut: 'bun' },
  { skin: '#f3cfae', hair: '#a8522a', shirt: '#4f9a86', trousers: '#2f3540', cut: 'long' }, { skin: '#6f452d', hair: '#1f1714', shirt: '#e9b93a', trousers: '#4a5a4c' },
  { skin: '#f3cfae', hair: '#d9a441', shirt: '#8d5aa0', trousers: '#4b4440', cut: 'long' }, { skin: '#e3ad82', hair: '#2c201b', shirt: '#e58a7b', trousers: '#39424e', cut: 'bun' }, { skin: '#f0c6a0', hair: '#8b8680', shirt: '#7f9a4f', trousers: '#5a4a3c' },
];
const words = (name: string) => name.replace(/(?<=[a-z])(?=[A-Z])/g, ' ');
const towards = ([x0, z0]: Spot, [x1, z1]: Spot) => Math.atan2(x1 - x0, z1 - z0);

export class Actor {
  readonly screen: Screen; readonly device: Device;
  person?: Person;
  doing = ''; /** Since when they wait for somebody else */ since?: number;
  private light?: Mesh<any, MeshBasicMaterial>;
  private isHome = true; private isSeated = false;
  private queue = Promise.resolve();

  constructor(readonly name: string, first: Step | undefined, private look_: Look, readonly settings: ActorOptions & Required<Pick<ActorOptions, 'home' | 'screen' | 'isSystem'>>) {
    const { at, facing = 0, width } = settings.screen;
    this.screen = new Screen(name, first); this.device = new Device(this.screen, width);
    this.device.position.set(...at); this.device.rotation.y = facing; scene.add(this.device);
    if (settings.isSystem) { this.light = new Mesh(new SphereGeometry(0.05), new MeshBasicMaterial({ color: '#7f8a9c' })); this.light.position.set(this.device.width / 2 - 0.06, this.device.height / 2 + 0.11, 0); this.device.add(this.light); this.does('Is ready'); }
    else if (!settings.comesFrom) this.appear(settings.home, settings.facing ?? 0);
    this.waits();
  }
  private appear(at: Spot, facing: number) { this.person = new Person({ ...this.look_, ...this.settings.look }, at, facing); scene.add(this.person.root); }
  get isHere() { return !!this.person || this.settings.isSystem; }
  /** What the views show that they read at any step */
  get see(): Data { return Object.fromEntries(steps.filter(({ type, name }) => type === 'actor' && name === this.name).flatMap(viewsOf).map(name => [name, states[name]])); }

  // What the place can use
  does(doing: string) { this.doing = doing; this.since = undefined; }
  waits(doing = this.settings.waits?.(this.see) ?? 'Waits') { if (this.since === undefined || this.doing !== doing) this.since = clock.now; this.doing = doing; }
  get waited() { return this.since === undefined ? 0 : clock.now - this.since; }
  /** Walks along these spots */
  async go(...way: Spot[]) { await this.getUp(); this.isHome = false; await this.person?.walk(way); }
  /** 0 is to the front, towards the camera. Math.PI is to the back wall */
  async face(angle: number) { await this.person?.face(angle); }
  /** Takes a thing into the hands. It is carried until it is put somewhere */
  async take(thing: Object3D, at: Point = [0, 0.2, 0.42]) { const { person } = this; if (!person) return; person.right = thing; await wait(0.15); await move(thing, person.body, at, 0.4); person.left = thing; }
  async put(thing: Object3D, to: Object3D, at: Point) { const { person } = this; if (person) { person.left = null; person.right = thing; await wait(0.15); } await move(thing, to, at, 0.4); if (person) person.right = null; }
  /** Moves the hands over something at this spot */
  async handle(thing: Object3D, seconds = 1.5) { const { person } = this; if (person) person.right = person.left = thing; await wait(seconds); if (person) person.right = person.left = null; }
  /** Does something as soon as everything before it is done. The story does not wait for it, but their own next step does */
  do(what: (me: Actor) => Promise<void>) { return this.queue = this.queue.then(() => what(this)); }
  free() { return this.queue; }

  // What the story uses
  private async getUp() { if (this.isSeated && this.person) { this.isSeated = false; await this.person.sit(this.settings.sitsNextTo!, false); } }
  /** Goes to the screen and looks at it */
  async look(what?: string) {
    const { settings: { screen: { at: [x, , z], from }, comesFrom, sitsNextTo, home } } = this;
    if (!this.person && comesFrom) { this.appear(comesFrom[0], towards(comesFrom[0], comesFrom[1] ?? home)); this.does('Comes in'); await this.person!.walk([...comesFrom.slice(1), sitsNextTo ?? from]); }
    const { person } = this;
    if (person && !this.isSeated) {
      const { x: px, z: pz } = person.root.position;
      if (!sitsNextTo && Math.hypot(px - from[0], pz - from[1]) > 0.05) { this.does('Goes to the screen'); this.isHome = false; await person.walk([from]); }
      await person.face(towards(sitsNextTo ?? from, sitsNextTo ? [x, z + 0.01] : [x, z]));
      if (sitsNextTo) { await person.face(towards(from, [x, z])); await person.sit(from, true); this.isSeated = true; }
    }
    this.does(`Looks at ${what ? words(what) : 'the screen'}`); if (person) person.gaze = this.device; this.light?.material.color.set('#ffb84d');
    await wait(0.8);
  }
  async work(command: string, data: Data) {
    const work = this.settings.work?.[command];
    if (work) { if (this.person) this.person.gaze = null; await work(this, data); await this.look(); } else await wait(0.4);
  }
  /** Touches the fields and the button, like anybody else who uses the application. If somebody was faster, there is nothing left to press */
  async press(command: string, data: Data, expected: Happened[], done: () => boolean) {
    const { person, screen, device } = this;
    if (screen.taken) { this.waits('Leaves the screen to you'); await until(() => !screen.taken); }
    for (const { at, name } of done() ? [] : screen.touches(command, data)) {
      this.does(person ? 'Uses the screen' : words(command));
      device.point(at); if (person) { person.right = device.finger; await wait(0.5); }
      if (name) { screen.fill(command, data, name); await wait(0.35); }
    }
    if (!done()) await screen.press(command, data, expected);
    await wait(0.3); if (person) person.right = person.gaze = null;
  }
  /** Nothing to do right now: back to where they wait */
  rest() {
    void this.do(async () => {
      this.light?.material.color.set('#7f8a9c');
      if (this.person && !this.isHome && !this.settings.sitsNextTo) { this.person.gaze = null; await this.go(this.settings.home); await this.face(this.settings.facing ?? 0); this.isHome = true; }
      this.waits();
    });
  }
}

// Who there is, in the order of the story, and with which device
const names = [...new Set(steps.filter(({ type }) => type === 'actor').map(({ name }) => name))];
const people = names.map((name, i) => {
  const mine = steps.filter(step => step.type === 'actor' && step.name === name), first = mine.find(wireframeOf) ?? mine[0], own = options.actors?.[name] ?? {};
  const isSystem = own.isSystem ?? (!mine.some(step => step.wireframes?.length) && /system|service|server|automat|robot|scheduler|worker|device|sensor|machine|gateway|watcher|notifier|publisher/i.test(`${mine[0].role} ${name}`));
  return { name, own, first, isSystem, isPhone: !isSystem && (wireframeOf(first)?.width ?? 768) <= 500, isWide: (wireframeOf(first)?.width ?? 768) > 900, look: looks[i % looks.length] };
});

// Without a place of their own: screens along the back wall, whoever has a phone sits at a table in front
const behind = people.filter(({ isPhone }) => !isPhone), guests = people.filter(({ isPhone }) => isPhone), spaces = behind.map(({ isWide }) => isWide ? 3.3 : 2.7), long = spaces.reduce((sum, space) => sum + space, 0);
const width = options.width ?? Math.max(6.5, long + 1, guests.length * 2.4 + 1), depth = options.depth ?? (guests.length ? 6.3 : 4.2);
export const room = { width, depth };
buildRoom(width, depth);
function settle({ own, isPhone, isSystem, isWide, name }: typeof people[number]) {
  if (own.home && own.screen) return { ...own, home: own.home, screen: own.screen, isSystem };
  if (isPhone) {
    const x = (guests.findIndex(guest => guest.name === name) - (guests.length - 1) / 2) * 2.4, z = 1.6, chair: Spot = [x - 0.72, z - 0.1];
    scene.add(disc(0.5, 0.045, paint.desk, [x, 0.66, z]), turned([[0, 0], [0.2, 0], [0.18, 0.03], [0.045, 0.06], [0.04, 0.66], [0, 0.66]], '#5d4636', [x, 0, z]), disc(0.19, 0.06, paint.trim, [chair[0], 0.37, chair[1]]), turned([[0, 0], [0.16, 0], [0.15, 0.03], [0.035, 0.05], [0.035, 0.38], [0, 0.38]], '#5d4636', [chair[0], 0, chair[1]]), box(0.1, 0.05, 0.1, '#20242c', [x - 0.12, 0.705, z - 0.05]));
    return { home: chair, screen: { at: [x - 0.12, 0.95, z - 0.05] as Point, facing: -0.55, from: chair }, comesFrom: [[-width / 2 - 2.5, 0.5], [chair[0], 0.5]] as Spot[], sitsNextTo: [chair[0], chair[1] - 0.5] as Spot, isSystem, ...own };
  }
  const i = behind.findIndex(one => one.name === name), x = spaces.slice(0, i).reduce((sum, space) => sum + space, 0) + spaces[i] / 2 - long / 2;
  if (isSystem) { scene.add(box(1.5, 2.25, 0.3, '#39424e', [x, 0, BACK + 0.2]), box(1.3, 0.5, 0.02, '#2c333d', [x, 0.25, BACK + 0.36])); return { home: [x, -1.3] as Spot, screen: { at: [x, 1.45, BACK + 0.4] as Point, from: [x, -2.2] as Spot, width: 1 }, isSystem, ...own }; }
  const plaque = sign(words(name), 1.2, 0.26, '#fff6e6'); plaque.position.set(x, 0.55, -0.49);
  scene.add(box(1.9, 0.88, 0.62, paint.desk, [x, 0, -0.82]), box(2, 0.05, 0.7, '#e8cfa6', [x, 0.88, -0.82]), plaque, box(0.12, 0.12, 0.3, '#20242c', [x + 0.35, 1.9, BACK + 0.15]));
  return { home: [x - 0.3, -1.45] as Spot, screen: { at: [x + 0.35, isWide ? 1.75 : 1.87, BACK + 0.35] as Point, from: [x - (isWide ? 0.75 : 0.45), -2.4] as Spot }, isSystem, ...own };
}
export const actors = people.map(one => new Actor(one.name, one.first, one.look, settle(one)));
export const byName = Object.fromEntries(actors.map(actor => [actor.name, actor]));
export { Group, tween };
