/** The real application, in use: its store, its commands, its views and its pages. The scene only listens to what happens here */
import { createEventStore, InMemoryStorage } from 'boundlessdb/browser';
import { consistency, Refused, type KitchenEvent } from '../events';
import { commands, views } from '../kitchen';

const store = createEventStore({ storage: new InMemoryStorage(), consistency });
type Views = typeof views;
type States = { [Name in keyof Views]: ReturnType<Views[Name]['init']> };
export type Data = Record<string, unknown>;
export const states = Object.fromEntries(Object.entries(views).map(([name, view]) => [name, view.init()])) as States;
export const happened: KitchenEvent[] = [];

const listeners: ((event: KitchenEvent) => void)[] = [], screens = new Set<Screen>();
export const listen = (listener: (event: KitchenEvent) => void) => listeners.push(listener);

async function execute(name: string, data: Data) {
  const { events } = await store.execute((commands as any)[name](data));
  for (const { type, data } of events) {
    const event = { type, data } as KitchenEvent;
    for (const [name, view] of Object.entries(views)) (states as any)[name] = view.evolve((states as any)[name], event as any);
    happened.push(event);
    for (const listener of listeners) listener(event);
  }
  for (const screen of screens) screen.show();
}

let count = 0;
/** The screen of one actor. The page is there twice, with the same content: on the device in the scene, and large next to it */
export class Screen {
  readonly inScene = document.createElement('section');
  readonly large = document.createElement('section');
  private both = [this.inScene, this.large];
  private shown = '';
  private touched = -Infinity;

  constructor(readonly kind: 'phone' | 'monitor', private html: (view: any) => string, private view?: keyof Views) {
    for (const station of this.both) { station.className = `station ${kind}`; station.innerHTML = '<div class="page"></div><p class="says" role="status"></p>'; }
    this.inScene.inert = true;
    for (const touch of ['pointerdown', 'keydown', 'input']) this.large.addEventListener(touch, () => { this.touched = performance.now(); });
    this.large.addEventListener('input', () => { const copies = this.inScene.querySelectorAll('input'); this.large.querySelectorAll('input').forEach((input, i) => { copies[i].value = input.value; }); });
    this.large.addEventListener('submit', event => { event.preventDefault(); this.send(event.target as HTMLFormElement); });
    screens.add(this); this.show();
  }
  /** Somebody in front of the browser uses this page right now, so the figure keeps its hands off */
  get taken() { return performance.now() - this.touched < 6000; }

  /** As in the application: only what has changed is drawn again */
  show() {
    const html = this.html(this.view && states[this.view]);
    if (html === this.shown) return;
    this.shown = html;
    for (const station of this.both) {
      station.querySelector('.page')!.innerHTML = html;
      // The same page is there several times, so each one needs its own ids
      const id = ++count;
      for (const element of station.querySelectorAll('[id]')) element.id += id;
      for (const label of station.querySelectorAll<HTMLLabelElement>('label[for]')) label.htmlFor += id;
    }
  }
  /** The forms that belong to the command, in the scene and next to it. None, if the page does not offer it (any more) */
  private forms(command: string, data: Data) {
    return this.both.flatMap(station => [...station.querySelectorAll<HTMLFormElement>(`form[data-command="${command}"]`)].find(form =>
      Object.entries(data).every(([name, value]) => { const input = form.querySelector<HTMLInputElement>(`input[name="${name}"]`); return input && (input.type !== 'hidden' || input.value === String(value)); })) ?? []);
  }
  /** What has to be touched in the scene to do it: the fields, and then the button */
  touches(command: string, data: Data) { return [...this.forms(command, data)[0]?.querySelectorAll<HTMLInputElement | HTMLButtonElement>('input:not([type=hidden]), button') ?? []]; }
  /** Types into the form, or only into one of its fields */
  fill(command: string, data: Data, only?: string) {
    const forms = this.forms(command, data);
    for (const form of forms) for (const [name, value] of Object.entries(data)) if (!only || only === name) form.querySelector<HTMLInputElement>(`input[name="${name}"]`)!.value = String(value);
    return forms;
  }
  async press(command: string, data: Data) {
    const forms = this.fill(command, data);
    for (const form of forms) form.querySelector('button')!.classList.add('pressed');
    if (forms.length) await this.send(forms[0]);
    for (const form of forms) form.querySelector('button')!.classList.remove('pressed');
  }
  private async send(form: HTMLFormElement) {
    const data: Data = {};
    for (const input of form.querySelectorAll<HTMLInputElement>('input[name]')) data[input.name] = input.type === 'number' ? Number(input.value) : input.value;
    let says = '';
    try { await execute(form.dataset.command!, data); } catch (error) { if (!(error instanceof Refused)) throw error; says = error.message; }
    for (const station of this.both) { station.querySelector('.says')!.textContent = says; if (!says) station.querySelectorAll('form').forEach(form => form.reset()); }
  }
}
