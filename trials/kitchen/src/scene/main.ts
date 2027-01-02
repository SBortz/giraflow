/** The place with its screens, or all screens at once. What belongs to the whole film is in watch.ts */
import { ACESFilmicToneMapping, PCFShadowMap, Raycaster, Vector2, Vector3, WebGLRenderer } from 'three';
import { CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js';
import '../style.css';
import './scene.css';
import { places, type Place } from './actors';
import { Director } from './camera';
import { scene } from './room';
import { story, tell } from './story';
import { clock, tick } from './time';

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const write = (element: HTMLElement, text: string) => { if (element.textContent !== text) element.textContent = text; };
const say = (message: object) => parent.postMessage(message, location.origin);
const canvas = find<HTMLCanvasElement>('scene'), renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true }), pages = new CSS3DRenderer(), director = new Director(canvas), { camera } = director;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
find('place').prepend(pages.domElement);
new ResizeObserver(() => { const { clientWidth, clientHeight } = find('place'); renderer.setSize(clientWidth, clientHeight, false); pages.setSize(clientWidth, clientHeight); director.resize(clientWidth, clientHeight); }).observe(find('place'));

// What to see: the place, or all screens at once. And whom to follow there: whoever does the next step, one of them, or nobody
const STORY = 'The story', EVERYBODY = 'Everybody', here = ({ person }: Place) => !!person;
const asked = new URLSearchParams(location.search), actorNames = [...new Set(places.map(({ actor }) => actor))];
const look = { follow: asked.get('follow') ?? STORY, view: asked.get('view') ?? 'Place', open: asked.get('open') ?? '' };
function set(change: Partial<typeof look>) { if (change.follow) director.cut(); Object.assign(look, change); arrange(); say({ look }); }
const buttons = (nav: string, key: 'follow' | 'view', names: string[]) => names.map(name => {
  const button = document.createElement('button'); button.textContent = name; find(nav).append(button);
  button.onclick = () => set({ [key]: name });
  return () => { button.ariaPressed = String(look[key] === name); button.classList.toggle('now', story.actor?.place.actor === name); };
});
const rows = [...buttons('who', 'follow', [STORY, EVERYBODY, ...actorNames]), ...buttons('view', 'view', ['Place', 'Screens'])];
const placeOf = (actor: string) => places.find(place => place.actor === actor && here(place)) ?? places.find(place => place.actor === actor)!;
const waits = ({ since, waited }: Place) => since === undefined ? '' : ` for ${Math.floor(waited / 60)}:${String(Math.floor(waited % 60)).padStart(2, '0')}`;

// The screens: on the devices in the place, next to each other, or one of them in front
const cards = new Map(places.map(place => {
  const card = document.createElement('article'), name = document.createElement('h2'), doing = document.createElement('p');
  name.textContent = place.name; card.append(name, doing, place.screen.large);
  return [place, { card, update() { write(doing, place.doing + waits(place)); card.classList.toggle('now', story.actor?.place === place); } }];
}));
const front = find<HTMLDialogElement>('front'), closer = find('close');
let inFront: Place | undefined, next: Place[] = [], last: Place | undefined;
function arrange() {
  const isPlace = look.view === 'Place', wanted = isPlace && look.open ? placeOf(look.open) : undefined, all = isPlace ? [] : places.filter(place => here(place) || place === placeOf(place.actor));
  find('screens').hidden = isPlace; document.body.classList.toggle('screens', !isPlace);
  if (all.length !== next.length || all.some((place, i) => place !== next[i])) { next = all; find('screens').replaceChildren(...all.map(place => cards.get(place)!.card)); fit(); }
  if (wanted === inFront) return;
  const before = inFront; inFront = wanted;
  if (!wanted) { if (before && isPlace) cards.get(before)!.card.remove(); front.close(); return; }
  front.replaceChildren(closer, cards.get(wanted)!.card);
  if (!front.open) front.show();
  fit(); grow(wanted);
}
/** As large as there is room, so that nothing has to be scrolled */
function fit() {
  const fits = (box: HTMLElement, height: () => number, room: number) => { let zoom = 1.5; do box.style.setProperty('--zoom', String(zoom -= 0.05)); while (zoom > 0.35 && (height() > room || box.scrollWidth > box.clientWidth + 1)); };
  const all = find('screens'), { clientHeight } = document.body;
  if (!all.hidden) fits(all, () => all.scrollHeight, all.clientHeight);
  if (front.open) fits(front, () => front.offsetHeight, clientHeight - front.offsetTop - 14);
}
addEventListener('resize', fit);
/** It comes from where it is in the place */
function grow({ device }: Place) {
  const { left, top, width, height } = front.getBoundingClientRect(), at = device.getWorldPosition(new Vector3()).project(camera);
  const x = (at.x + 1) / 2 * canvas.clientWidth - left - width / 2, y = (1 - at.y) / 2 * canvas.clientHeight - top - height / 2;
  front.animate([{ transform: `translate(${x}px, ${y}px) scale(.15)`, opacity: 0.3 }, {}], { duration: 420, easing: 'cubic-bezier(.2, .8, .2, 1)' });
}
closer.onclick = () => set({ open: '' });
find('open').onclick = () => set({ open: followed().actor });
addEventListener('keydown', event => { if (event.key === 'Escape') set({ open: '' }); });

const followed = () => look.follow === STORY || look.follow === EVERYBODY ? last ?? places[0] : placeOf(look.follow);
function show() {
  last = story.actor?.place ?? last;
  arrange();
  const now = followed();
  find('open').hidden = now === inFront;
  write(find('name'), now.name); write(find('doing'), now.doing + waits(now)); write(find('differs'), story.differs.join('\n'));
  for (const { update } of cards.values()) update();
  for (const update of rows) update();
}

// A click on a screen brings it to the front, a click on a person follows them
const ray = new Raycaster(), from = new Vector2();
const at = ({ offsetX, offsetY }: MouseEvent) => {
  ray.setFromCamera(new Vector2(offsetX / canvas.clientWidth * 2 - 1, 1 - offsetY / canvas.clientHeight * 2), camera);
  return places.filter(here).flatMap(place => [{ place, isScreen: true, hit: ray.intersectObject(place.device)[0] }, { place, isScreen: false, hit: ray.intersectObject(place.person!.root)[0] }])
    .filter(({ hit }) => hit).sort((a, b) => a.hit.distance - b.hit.distance)[0];
};
canvas.addEventListener('pointerdown', event => from.set(event.offsetX, event.offsetY));
canvas.addEventListener('click', event => {
  if (from.distanceTo(new Vector2(event.offsetX, event.offsetY)) > 6) return;
  const found = at(event);
  if (!found) set({ open: '' }); else if (found.isScreen) set({ open: found.place.actor }); else set({ follow: found.place.actor });
});
canvas.addEventListener('pointermove', event => { if (event.pointerType === 'mouse') canvas.style.cursor = at(event) ? 'pointer' : ''; });

// The film: it plays, stands still, or is wound to a step without being drawn
let isPlaying = false, isWinding = false;
function pass(seconds: number) {
  for (let left = seconds; left > 0; left -= 0.03) tick(Math.min(left, 0.03));
  for (const { person, waited } of places) if (person) { person.waiting = waited; person.update(seconds, clock.now); }
}
/** Everybody gets their turn between two moments, because what they do is written down one after the other */
const turn = () => new Promise<void>(done => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); done(); }; port2.postMessage(0); });
async function wind(to: number) {
  isWinding = true;
  while (story.step < to && !story.over) { pass(0.06); await turn(); }
  isWinding = false; director.jump();
}
addEventListener('message', ({ data, source }) => {
  if (source !== parent) return;
  if (data.wind !== undefined) void wind(data.wind);
  if (data.play !== undefined) isPlaying = data.play;
});

void tell();
void wind(Number(asked.get('at') ?? 0)).then(() => { said = story.step; say({ ready: true }); if (parent === window) isPlaying = true; });
let before = performance.now(), said = -1, wasOver = false;
renderer.setAnimationLoop(now => {
  const real = Math.min(0.1, (now - before) / 1000); before = now;
  if (isWinding) return;
  if (isPlaying) pass(real);
  if (story.step !== said) say({ step: said = story.step });
  if (story.over && !wasOver) { wasOver = true; say({ over: true }); }
  show();
  if (look.view !== 'Place') return;
  director.update(look.follow === EVERYBODY ? undefined : look.follow === STORY ? story.actor?.place : placeOf(look.follow), real);
  renderer.render(scene, camera); pages.render(scene, camera);
});
