/**
 * The people of the model, and what they do with their hands. Everybody looks only at their own view and uses their own page.
 * They first do the work, then they press the button, and only what has happened after that lets the things go on to the next one.
 */
import { Group, type Object3D } from 'three';
import { page as assemblyPage } from '../pages/finish-burger';
import { page as grillPage } from '../pages/grill-patties';
import { page as counterPage } from '../pages/hand-over-order';
import { page as guestPage } from '../pages/place-order';
import { listen, Screen, states, type Data } from './app';
import { Device } from './device';
import { Person, type Look, type Spot } from './person';
import { board, counter, grill, LANE, onCounter, onGrill, onWarm, returnShelf, scene, STAFF_LANE, tables, trays, warm, type Table } from './room';
import { box, discard, move } from './shapes';
import { cook, layers, onTray, patty, plate, tray, type Patty } from './things';
import { animate, clock, tween, until, wait } from './time';

const many = (count: number, one: string, more: string) => `${count} ${count === 1 ? one : more}`;
const towards = ([x0, z0]: Spot, [x1, z1]: Spot) => Math.atan2(x1 - x0, z1 - z0);

/** Somebody at their place, with their device */
export class Place {
  person?: Person; readonly device: Device;
  doing = ''; /** Since when they wait for somebody else */ since?: number;
  constructor(readonly actor: string, readonly name: string, readonly screen: Screen) { this.device = new Device(screen); }
  does(doing: string) { this.doing = doing; this.since = undefined; }
  waits(doing: string) { if (this.since === undefined || this.doing !== doing) this.since = clock.now; this.doing = doing; }
  get waited() { return this.since === undefined ? 0 : clock.now - this.since; }

  async look(what = 'the screen') { this.does(`Looks at ${what}`); this.person!.gaze = this.device; await wait(0.8); }
  /** Touches the fields and the button on the device, like anybody else who uses the application. If somebody was faster, there is nothing left to press */
  async press(command: string, data: Data, done: () => boolean) {
    const { person, screen, device } = this;
    if (screen.taken) { this.waits('Leaves the screen to you'); await until(() => !screen.taken); }
    for (const at of done() ? [] : screen.touches(command, data)) {
      this.does('Uses the screen');
      device.point(at); person!.right = device.finger; await wait(0.6);
      if (at instanceof HTMLInputElement) { screen.fill(command, data, at.name); await wait(0.4); }
    }
    if (!done()) await screen.press(command, data);
    await wait(0.3); person!.right = person!.gaze = null;
  }
}

/** What has happened to the orders, and how far the things are. `finished` and `handed` come from the events */
type Order = { name: string; table: number; burgers: number; finished: number; onTray: number; handed: boolean; delivered: boolean; tray?: Group; slot: number };
const orders = new Map<string, Order>(), open = () => [...orders.values()];
let grilled = 0;
listen(({ type, data }) => {
  switch (type) {
    case 'OrderPlaced': orders.set(data.order, { name: data.order, table: data.table, burgers: data.burgers, finished: 0, onTray: 0, handed: false, delivered: false, slot: 0 }); break;
    case 'PattiesGrilled': grilled += data.count; break;
    case 'BurgerFinished': orders.get(data.order)!.finished++; break;
    case 'OrderHandedOver': orders.get(data.order)!.handed = true; break;
  }
  for (const one of staff) if (one.place.since !== undefined) one.place.waits(one.idle());
});

/** One of the actors of the model. The story and the daily work use them in the same way */
export interface Actor {
  place: Place; command: string;
  /** Goes to the device and looks at it */
  look(what?: string): Promise<void>;
  /** What their view tells them to do next */
  todo(): Data | undefined;
  /** What their hands do before they press the button */
  work(data: Data): Promise<void>;
  /** What follows from the things that have happened */
  settle(): Promise<void>;
  /** What they wait for */
  idle(): string;
}

abstract class Staff implements Actor {
  readonly place: Place; protected me: Person;
  abstract command: string; abstract todo(): Data | undefined; abstract work(data: Data): Promise<void>; abstract settle(): Promise<void>; abstract idle(): string;
  constructor(look: Look, screen: Screen, name: string, private home: Spot, private at: Spot, [x, y, z]: [number, number, number], angle = 0) {
    this.place = new Place(name, name, screen); this.me = this.place.person = new Person(look, home);
    this.place.device.position.set(x, y, z); this.place.device.rotation.y = angle;
    scene.add(this.me.root, this.place.device);
  }
  async go(...way: Spot[]) { await this.me.walk(way); }
  async look(what?: string) {
    const { x, z } = this.place.device.position;
    this.place.does('Goes to the screen'); await this.go(this.at); await this.me.face(towards(this.at, [x, z]));
    await this.place.look(what);
  }
  /** They have nothing to do right now, and go back to where they wait */
  resting = Promise.resolve();
  rest() { return this.resting = this.resting.then(async () => { this.place.waits(this.idle()); this.me.gaze = null; await this.go(this.home); await this.me.face(0); }); }
}

class Grill extends Staff {
  command = 'GrillPatties';
  private dish = plate(); private onGrill: Patty[] = []; private brought = 0;
  constructor() {
    super({ skin: '#f0c6a0', hair: '#5a3a26', shirt: '#ffffff', trousers: '#4d5663', hat: 'toque', apron: '#b5402a' }, new Screen('monitor', grillPage, 'GrillBoard'), 'Grill', [-2.9, -1.8], [-2.7, -2.46], [-1.9, 1.87, -2.9]);
    this.dish.position.set(0.24, 0.2, 0.3); this.me.body.add(this.dish); this.me.left = this.dish;
  }
  idle() { const { pattiesToGrill } = states.GrillBoard; return pattiesToGrill > 0 ? `Has ${many(pattiesToGrill, 'patty', 'patties')} to grill` : 'Waits for orders'; }
  todo() { const { pattiesToGrill } = states.GrillBoard; return pattiesToGrill > 0 ? { count: Math.min(6, pattiesToGrill) } : undefined; }
  private stack = (i: number): [number, number, number] => [0, 0.012 + i * 0.046, 0];
  private async carry(patties: Patty[], to: Object3D, at: (i: number) => [number, number, number]) { this.me.right = patties[0]; await Promise.all(patties.map((patty, i) => move(patty, to, at(i), 0.4))); this.me.right = null; }

  async work({ count }: Data) {
    const { me, place, onGrill: there } = this, raw = Array.from({ length: Number(count) - there.length }, patty);
    if (!raw.length) return;
    place.does(`Fetches ${many(raw.length, 'patty', 'patties')}`); me.gaze = null;
    await this.go([-3.1, -2.38]); await me.face(Math.PI);
    for (const patty of raw) { patty.position.set(-3.1, 1, -2.8); scene.add(patty); }
    await this.carry(raw, this.dish, this.stack);
    await this.go([-2.9, -1.8]); await me.face(0);
    place.does(`Grills ${many(raw.length, 'patty', 'patties')}`); grill.busy = true;
    for (const patty of [...raw].reverse()) {
      await me.put(patty, counter, onGrill(there.length), 0.25); there.push(patty);
      let done = 0; animate(dt => { cook(patty, done = Math.min(1, done + dt / 5)); return done === 1; });
    }
    await wait(2);
    for (const patty of raw) { me.right = patty; await wait(0.15); const { x, y, z } = patty.position; patty.rotation.x = Math.PI - 0.01; await move(patty, counter, [x, y, z], 0.3, 0.16); }
    me.right = null;
    await wait(2.5);
  }
  /** What is reported as grilled goes to the assembly */
  async settle() {
    const { me, onGrill: there } = this, count = grilled - this.brought;
    if (count <= 0) return;
    while (there.length < count) { const some = patty(); cook(some, 1); some.position.set(...onGrill(there.length)); counter.add(some); there.push(some); }
    const ready = there.splice(0, count);
    this.place.does(`Brings ${many(count, 'patty', 'patties')} to the assembly`);
    await this.go([-2.9, -1.8]); await me.face(0);
    for (const [i, patty] of ready.entries()) await me.put(patty, this.dish, this.stack(i), 0.25);
    grill.busy = there.length > 0;
    await this.go([-1.75, -1.8]); await me.face(0.1);
    const before = warm.children.length - 1;
    await this.carry(ready, warm, i => onWarm(before + i));
    this.brought += count;
  }
}

class Assembly extends Staff {
  command = 'FinishBurger';
  private burger?: Group;
  constructor() { super({ skin: '#8d5a3b', hair: '#241a16', shirt: '#f4ead9', trousers: '#39424e', cut: 'bun', apron: '#3f7a5a' }, new Screen('monitor', assemblyPage, 'AssemblyBoard'), 'Assembly', [-0.5, -1.8], [-0.33, -2.46], [0.35, 1.87, -2.9]); }
  idle() { return this.todo() ? 'Has a burger to assemble' : states.AssemblyBoard.next.length ? 'Waits for patties' : 'Waits for orders'; }
  todo() { const { next, pattiesReady } = states.AssemblyBoard; return next.length && pattiesReady > 0 ? { order: next[0].order } : undefined; }
  private newBurger() { const burger = this.burger = new Group(); burger.position.set(...board); counter.add(burger); return burger; }

  async work({ order }: Data) {
    const { me, place } = this;
    if (this.burger || states.AssemblyBoard.pattiesReady < 1) return;
    me.gaze = null; await this.go([-0.5, -1.8]); await me.face(0);
    if (warm.children.length < 2) { place.waits('Waits for patties'); await until(() => warm.children.length > 1); }
    place.does(`Assembles a burger for order ${order}`);
    const burger = this.newBurger();
    for (const { make, from, height } of layers) {
      const part = make?.() ?? warm.children.at(-1)!;
      if (make) { part.position.set(from[0], from[1] - counter.position.y, from[2]); counter.add(part); }
      await me.put(part, burger, [0, height, 0], 0.25);
    }
  }
  /** What is reported as finished goes onto the tray of its order */
  async settle() {
    const { me, place } = this, order = open().find(order => order.finished > order.onTray);
    if (!order) return;
    place.does(`Puts the burger on the tray of order ${order.name}`);
    await this.go([-0.5, -1.8]); await me.face(0);
    if (!this.burger) {
      if (warm.children.length > 1) discard(warm.children.at(-1)!);
      const burger = this.newBurger();
      for (const { make, height } of layers) { const part = make?.() ?? patty(); if (!make) cook(part as Patty, 1); part.position.y += height; burger.add(part); }
    }
    if (!order.tray) {
      const taken = new Set(open().filter(order => order.tray && !order.delivered).map(order => order.slot));
      while (taken.has(order.slot)) order.slot++;
      order.tray = tray(order.name, order.table); order.tray.position.set(trays[0], 0.1, trays[2]); counter.add(order.tray);
      await this.go([onCounter(order.slot)[0] - 0.35, -1.8]); await me.face(0);
      await me.put(order.tray, counter, onCounter(order.slot));
      await this.go([-0.5, -1.8]); await me.face(0);
    }
    const burger = this.burger!; this.burger = undefined;
    me.right = burger; await move(burger, me.body, [0, 0.22, 0.36]); me.left = burger;
    await this.go([onCounter(order.slot)[0], -1.8]); await me.face(0);
    me.left = null; await me.put(burger, order.tray, onTray(order.onTray));
    order.onTray++;
  }
}

class Counter extends Staff {
  command = 'HandOverOrder';
  constructor() { super({ skin: '#f3cfae', hair: '#a8522a', shirt: '#3f6f9e', trousers: '#2f3540', cut: 'long', apron: '#f4ead9' }, new Screen('monitor', counterPage, 'CounterBoard'), 'Counter', [2.2, -0.15], [2.27, -0.26], [3.05, 1.87, -0.72], -0.1); }
  idle() { return this.todo() ? 'Has an order to hand over' : 'Waits for finished burgers'; }
  todo() { const [next] = states.CounterBoard.ready; return next && { order: next.order }; }
  async work({ order }: Data) { await this.deliver(orders.get(String(order))!); }
  async settle() { const order = open().find(order => order.handed && !order.delivered); if (order) await this.deliver(order); }

  private async deliver(order: Order) {
    const { me, place } = this, table = tables.find(({ number }) => number === order.table), before = open().find(other => other !== order && other.table === order.table && other.delivered);
    if (order.delivered) return;
    me.gaze = null;
    if (order.onTray < order.burgers) { place.waits(`Waits for the tray of order ${order.name}`); await until(() => order.onTray === order.burgers); }
    if (before && table) { place.waits(`Waits until table ${order.table} has eaten`); await until(() => !orders.has(before.name)); }
    place.does(`Takes order ${order.name}`);
    const [x] = onCounter(order.slot);
    await this.go([x, -0.18]); await me.face(Math.PI);
    me.right = order.tray!; await wait(0.15); await move(order.tray!, me.body, [0, 0.2, 0.44], 0.45); me.left = order.tray!;
    place.does(table ? `Brings order ${order.name} to table ${order.table}` : `Finds no table ${order.table}, puts order ${order.name} away`);
    await inTheLane(async () => {
      if (table) { await this.go([x, STAFF_LANE], [table.staff[0], STAFF_LANE], table.staff); await me.face(0); await move(order.tray!, table.serve, [0, table.serve.children.length * 0.03, 0], 0.45); }
      else { await this.go([x, STAFF_LANE], [returnShelf.way[0], STAFF_LANE], returnShelf.way); await me.face(0); await returnShelf.take(order.tray!); }
      order.delivered = true; me.left = me.right = null;
      await this.go([me.root.position.x, STAFF_LANE], [2.2, STAFF_LANE]);
    });
  }
}

/** Only one of them at a time walks between counter and tables, so nobody runs into anybody */
let lane = Promise.resolve();
const inTheLane = (walk: () => Promise<void>) => (lane = lane.then(walk));

const looks: Look[] = [
  { skin: '#f3cfae', hair: '#d9a441', shirt: '#6a8fc4', trousers: '#3d4a63', cut: 'long' },
  { skin: '#6f452d', hair: '#1f1714', shirt: '#e9b93a', trousers: '#4a5a4c' },
  { skin: '#e3ad82', hair: '#2c201b', shirt: '#8d5aa0', trousers: '#4b4440', cut: 'bun' },
  { skin: '#f0c6a0', hair: '#8b8680', shirt: '#4f9a86', trousers: '#5a4a3c' },
  { skin: '#a8714a', hair: '#33221a', shirt: '#e58a7b', trousers: '#39424e', cut: 'long' },
  { skin: '#f3cfae', hair: '#8a4a26', shirt: '#f4ead9', trousers: '#56708f' },
  { skin: '#8d5a3b', hair: '#241a16', shirt: '#5f9140', trousers: '#39424e', cut: 'short' },
];
let visits = 0;

/** A table, and whoever sits there */
class Guest implements Actor {
  readonly place: Place; command = 'PlaceOrder';
  private coming?: Promise<void>;
  constructor(readonly table: Table) { this.place = new Place('Guest', `Guest, table ${table.number}`, new Screen('phone', guestPage)); this.place.device.add(box(0.24, 0.03, 0.2, '#20242c', [0, -0.5, 0])); }
  private mine = () => open().filter(order => order.table === this.table.number);
  idle() { return 'Waits'; }
  todo() { return this.place.person && !this.mine().length ? { table: this.table.number, burgers: 1 + Math.floor(Math.random() * 3) } : undefined; }
  async settle() {}
  async work() { this.place.does('Decides what to order'); await wait(1); }
  async look(what?: string) { await (this.coming ??= this.comeIn()); await this.place.look(what); }

  /** Sits down and puts the phone on the table */
  private async comeIn() {
    const { place, table, place: { device } } = this, me = new Person(looks[visits++ % looks.length], [-7.5, LANE], Math.PI / 2);
    await inTheLane(async () => {
      place.person = me; place.does('Comes in'); scene.add(me.root);
      device.scale.setScalar(0.25); device.position.set(0.05, 0.3, 0.3); device.rotation.set(-0.75, Math.PI, 0); me.body.add(device); me.left = device;
      await me.walk([[table.beside[0], LANE], table.beside]); await me.face(table.angle); await me.sit(table.chair, true);
    });
    me.left = null; me.right = device;
    await Promise.all([move(device, table.stand, [0, 0, 0], 0.7), tween(0.7, k => device.scale.setScalar(0.25 + 0.75 * k))]);
    me.right = null;
    this.stay();
  }
  /** Waits for the burgers, eats them and leaves */
  private async stay() {
    const { place, table, mine, place: { device } } = this, me = place.person!;
    await until(() => mine().length > 0);
    while (mine().length) {
      const order = mine().find(({ delivered, handed }) => delivered && handed);
      if (!order) { if (!me.gaze) place.waits(`Waits for ${many(mine().reduce((sum, { burgers }) => sum + burgers, 0), 'burger', 'burgers')}`); await wait(0.2); continue; }
      place.does('Eats');
      for (const burger of order.tray!.children.slice(2).reverse()) {
        me.right = burger; await move(burger, me.body, [0, 0.42, 0.3], 0.4); me.left = burger;
        for (const left of [0.8, 0.6, 0.4, 0]) {
          await move(burger, me.body, [0, 0.56, 0.25], 0.25, 0); burger.scale.setScalar(left || 0.001);
          await move(burger, me.body, [0, 0.42, 0.3], 0.25, 0); await wait(0.6);
        }
        me.left = me.right = null; burger.removeFromParent();
      }
      orders.delete(order.name);
    }
    place.does('Leaves');
    me.right = device; await Promise.all([move(device, me.body, [-0.1, 0.1, 0.25]), tween(0.3, k => device.scale.setScalar(1 - 0.75 * k))]); device.removeFromParent();
    const [stack, ...more] = table.serve.children;
    for (const tray of more) stack.attach(tray);
    await inTheLane(async () => {
      me.right = stack; await move(stack, me.body, [0, 0.22, 0.42]); me.left = stack;
      await me.sit(table.beside, false);
      await me.walk([[table.beside[0], LANE], [returnShelf.way[0], LANE], returnShelf.way]); await me.face(0);
      me.left = null; await returnShelf.take(stack); me.right = null;
      await me.walk([[returnShelf.way[0], LANE], [-4.6, STAFF_LANE]]);
    });
    await me.walk([[-7.5, STAFF_LANE]]);
    discard(me.root); place.person = this.coming = undefined;
  }
}

const staff: Staff[] = [new Grill(), new Assembly(), new Counter()], guests = tables.map(table => new Guest(table));
export const actors: Actor[] = [...guests, ...staff];
export const places = actors.map(({ place }) => place);
/** Who does a step of the model. A guest sits at the table of the example */
export const actorOf = (name: string, example?: Data) => actors.find(({ place }) => place.actor === name && (!example || !('table' in example) || place.name.endsWith(` ${example.table}`))) ?? actors.find(({ place }) => place.actor === name)!;
/** Everybody except for one goes back to where they wait */
export const rest = (except?: Actor) => { for (const one of staff) if (one !== except) one.rest(); };
/** Everybody does what follows from the things that have happened */
export const settle = () => Promise.all(staff.map(async one => { await one.resting; await one.settle(); }));

/** After the story: everybody looks at their view and does what is to be done there */
export function goOn() {
  for (const one of staff) live(one);
  guests.forEach(async (guest, i) => { for (;;) { await until(() => !guest.place.person); await wait(1 + i * 6 + Math.random() * 6); await guest.look(); await turn(guest); } });
}
async function live(one: Staff) {
  for (;;) {
    await one.resting; await one.settle();
    if (one.todo()) { await one.look(); await turn(one); }
    else { await one.rest(); await until(() => !!one.todo()); }
  }
}
async function turn(actor: Actor) {
  const data = actor.todo();
  if (!data) return;
  await actor.work(data); await actor.look();
  await actor.place.press(actor.command, data, () => !actor.todo());
}
