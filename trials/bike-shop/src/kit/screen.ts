/** The screen of one actor. Its page is there twice, with the same content: on the device in the place, and as large as somebody wants it */
import { pages } from '../application';
import own from '../pages.css?raw';
import { listen, send, states, type Data, type Happened } from './app';
import { steps, viewsOf, wireframeOf, type Step } from './model';
import base from './pages.css?raw';
import { bare, entries, fillSketch, readSketch } from './sketch';

export type Kind = 'phone' | 'tablet' | 'desktop';
/** How high a page is, for its width */
const shapes: Record<Kind, number> = { phone: 1.56, tablet: 1.34, desktop: 0.64 };
/** Somebody has drawn this page for another step */
const like = (step: Step | undefined) => step && steps.find(other => other.type === 'actor' && other.name === step.name && other.wireframes?.length && viewsOf(other)[0] === viewsOf(step)[0]);
type Copy = { host: HTMLElement; page: HTMLElement; says: HTMLElement };

export class Screen {
  readonly width: number; readonly height: number; readonly kind: Kind;
  private copies: Copy[] = [];
  private step?: Step;
  private shown = '';
  private touched = -Infinity;

  constructor(private actor: string, first: Step | undefined) {
    this.width = wireframeOf(first)?.width ?? 768;
    this.kind = this.width <= 500 ? 'phone' : this.width <= 900 ? 'tablet' : 'desktop';
    this.height = Math.round(this.width * shapes[this.kind]);
    for (let i = 0; i < 2; i++) {
      const host = document.createElement('section'), root = host.attachShadow({ mode: 'open' });
      host.className = `station ${this.kind}`;
      Object.assign(host.style, { width: `${this.width}px`, height: `${this.height}px` }); host.style.setProperty('--size', `${{ phone: 18, tablet: 30, desktop: 24 }[this.kind]}px`);
      root.innerHTML = `<style>${base}</style><style class="drawn"></style><style>${own}</style><div class="page"></div><p class="says" role="status"></p>`;
      this.copies.push({ host, page: root.querySelector('.page')!, says: root.querySelector('.says')! });
    }
    this.inScene.inert = true;
    const { host, page } = this.copies[1];
    for (const touch of ['pointerdown', 'keydown', 'input']) host.addEventListener(touch, () => { this.touched = performance.now(); });
    page.addEventListener('input', () => { const others = this.copies[0].page.querySelectorAll<HTMLInputElement>('input, textarea, select'); page.querySelectorAll<HTMLInputElement>('input, textarea, select').forEach((input, i) => { if (others[i]) { others[i].value = input.value; others[i].checked = input.checked; } }); });
    page.addEventListener('submit', event => { event.preventDefault(); const form = event.target as HTMLFormElement; void this.send(form.dataset.command!, this.read(form)); });
    listen(() => this.show()); this.turnTo(first);
  }
  get inScene() { return this.copies[0].host; }
  get large() { return this.copies[1].host; }
  /** Somebody in front of the browser uses this page right now, so the figure keeps its hands off */
  get taken() { return performance.now() - this.touched < 6000; }

  /** The page for this step of the actor. It stays until the next one */
  turnTo(step: Step | undefined) { this.step = step; this.shown = ''; this.show(); }

  private show() {
    const { step, actor } = this, see: Data = Object.fromEntries(step ? viewsOf(step).map(name => [name, states[name]]) : []), isThere = Object.values(see).every(value => value !== undefined && value !== null);
    const page = pages[`${actor}/${step?.sendsCommand ?? (step && viewsOf(step)[0])}`] ?? pages[actor], sketch = page ? undefined : wireframeOf(step) ?? wireframeOf(like(step));
    const key = `${step?.tick} ${JSON.stringify(see)}`;
    if (key === this.shown) return;
    this.shown = key;
    const drawn = sketch && readSketch(sketch.text), html = !isThere ? '' : page ? page(see) : drawn ? drawn.html : bare(actor, see, step?.sendsCommand);
    this.copies.forEach(({ page: place, host }, i) => {
      host.shadowRoot!.querySelector('.drawn')!.textContent = drawn?.css ?? '';
      place.innerHTML = html;
      if (drawn) fillSketch(place, Object.values(see));
      // The same page is there twice, so each one needs its own ids
      for (const element of place.querySelectorAll('[id]')) element.id += `-${i}`;
      for (const label of place.querySelectorAll('label[for]')) label.setAttribute('for', `${label.getAttribute('for')}-${i}`);
      if (!page && step) place.insertAdjacentHTML('beforeend', '<span class="not-built">not built yet</span>');
    });
  }

  /** The button or the form for this command, and for this entry if there are several */
  private target({ page }: Copy, command: string, data: Data) {
    const all = [...page.querySelectorAll<HTMLElement>(`[data-command="${CSS.escape(command)}"]`)], meant = new Set(Object.values(data).filter(value => typeof value !== 'object').map(String));
    const values = (value: unknown): string[] => value && typeof value === 'object' ? Object.values(value).flatMap(values) : [String(value)];
    const isMeant = (element: HTMLElement) => {
      if (element instanceof HTMLFormElement) { const hidden = [...element.querySelectorAll<HTMLInputElement>('input[type=hidden]')]; return hidden.length > 0 && hidden.every(({ name, value }) => String(data[name]) === value); }
      for (let parent: Element | null = element; parent; parent = parent.parentElement) if (entries.has(parent)) return values(entries.get(parent)).some(value => meant.has(value));
      return false;
    };
    return all.find(isMeant) ?? all[0];
  }
  private fields(copy: Copy, command: string, data: Data) {
    const target = this.target(copy, command, data);
    return !target ? [] : Object.keys(data).flatMap(name => {
      const field = target.querySelector<HTMLInputElement>(`[name="${CSS.escape(name)}"]:not([type=hidden])`) ?? copy.page.querySelector<HTMLInputElement>(`[data-input="${CSS.escape(name)}"]`);
      return field ? [{ name, field }] : [];
    });
  }
  /** What has to be touched to do it: the fields, and then the button. Nothing, if the page does not offer it */
  touches(command: string, data: Data) {
    const [copy] = this.copies, target = this.target(copy, command, data);
    return target ? [...this.fields(copy, command, data).map(({ field, name }) => ({ at: field as HTMLElement, name })), { at: target.querySelector<HTMLElement>('button') ?? target, name: undefined }] : [];
  }
  fill(command: string, data: Data, only?: string) {
    for (const copy of this.copies) for (const { name, field } of this.fields(copy, command, data)) if (!only || only === name) {
      if (field instanceof HTMLInputElement && /checkbox|radio/.test(field.type)) field.checked = Boolean(data[name]); else if ('value' in field) field.value = String(data[name]); else (field as HTMLElement).textContent = String(data[name]);
    }
  }
  async press(command: string, data: Data, expected: Happened[]) {
    this.fill(command, data);
    const buttons = this.copies.flatMap(copy => { const target = this.target(copy, command, data); return target ? [target.querySelector('button') ?? target] : []; });
    for (const button of buttons) button.classList.add('pressed');
    await this.send(command, data, expected);
    for (const button of buttons) button.classList.remove('pressed');
  }
  private async send(command: string, data: Data, expected?: Happened[]) {
    const says = await send(command, data, expected);
    for (const copy of this.copies) { copy.says.textContent = says; if (!says) copy.page.querySelectorAll('form').forEach(form => form.reset()); }
  }
  private read(form: HTMLFormElement) {
    const data: Data = {};
    for (const input of form.querySelectorAll<HTMLInputElement>('[name]')) if (input.type !== 'radio' || input.checked) data[input.name] = input.type === 'checkbox' ? input.checked : input.type === 'number' || 'number' in input.dataset ? Number(input.value) : input.value;
    return data;
  }
}
