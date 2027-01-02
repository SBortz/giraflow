/** The page of the scene: the place, the story, the row of the actors, and their screens */
import { ACESFilmicToneMapping, PCFShadowMap, Raycaster, Vector2, WebGLRenderer } from 'three';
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
const canvas = find<HTMLCanvasElement>('scene'), renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true }), pages = new CSS3DRenderer(), director = new Director(canvas), { camera } = director;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
find('place').prepend(pages.domElement);
new ResizeObserver(() => { const { clientWidth, clientHeight } = find('place'); renderer.setSize(clientWidth, clientHeight, false); pages.setSize(clientWidth, clientHeight); director.resize(clientWidth, clientHeight); }).observe(find('place'));

// Whom to follow. Nobody means everybody. The address remembers it, so that it stays when the story begins again
const EVERYBODY = 'Everybody', here = ({ person }: Place) => !!person;
let chosen = places.find(({ name }) => name === decodeURIComponent(location.hash.slice(1)));
function choose(place?: Place) { chosen = place; director.cut(); history.replaceState(null, '', place ? `#${encodeURIComponent(place.name)}` : location.pathname); }
const row = [EVERYBODY, ...new Set(places.map(({ actor }) => actor))].map(actor => {
  const button = document.createElement('button'); button.textContent = actor; find('who').append(button);
  const mine = () => places.filter(place => place.actor === actor && here(place));
  // With several guests, every click goes on to the next one
  button.onclick = () => { const all = mine(); choose(all[(all.indexOf(chosen!) + 1) % all.length]); };
  return () => {
    button.ariaPressed = String((chosen?.actor ?? EVERYBODY) === actor); button.disabled = actor !== EVERYBODY && !mine().length;
    button.classList.toggle('now', !!story.actor && story.actor.place.actor === actor);
  };
});

// The screens: that of the chosen one, or all of them next to each other
const cards = new Map(places.map(place => {
  const card = document.createElement('article'), name = document.createElement('h2'), doing = document.createElement('p'), time = document.createElement('time');
  name.textContent = place.name; doing.append('', time); card.append(name, doing, place.screen.large);
  return [place, { card, update() {
    if (doing.firstChild!.nodeValue !== place.doing) doing.firstChild!.nodeValue = place.doing;
    write(time, place.since === undefined ? '' : ` for ${Math.floor(place.waited / 60)}:${String(Math.floor(place.waited % 60)).padStart(2, '0')}`);
    card.classList.toggle('now', story.actor?.place === place);
  } }];
}));
let shown: Place[] = [];
function show() {
  if (chosen && !here(chosen)) choose(places.find(place => place.actor === chosen!.actor && here(place)));
  const now = chosen ? [chosen] : places.filter(here);
  if (now.length !== shown.length || now.some((place, i) => place !== shown[i])) { shown = now; find('screens').replaceChildren(...now.map(place => cards.get(place)!.card)); find('screens').classList.toggle('all', !chosen); }
  for (const place of now) cards.get(place)!.update();
  for (const update of row) update();
}

// The story
let speed = 1;
find('stop').onclick = () => { story.stopped = !story.stopped; story.once = false; };
find('next').onclick = () => { story.stopped = false; story.once = true; };
find('faster').onclick = () => { speed = speed === 4 ? 1 : speed * 2; };
find('again').onclick = () => location.reload();
function told() {
  const { chapter, note, kind, name, text, number, count, over, stopped, differs } = story;
  write(find('chapter'), chapter); write(find('note'), note); write(find('differs'), differs.join('\n'));
  const step = find('step'); step.hidden = over || !number; step.dataset.kind = kind;
  write(step, `${number} of ${count} · ${kind} ${name}${text && ` · ${text}`}`);
  write(find('stop'), stopped ? 'Go on' : 'Stop'); find<HTMLButtonElement>('next').disabled = over; write(find('faster'), speed === 1 ? 'Faster' : `Faster ${speed}×`);
}

// A click on a person or on their screen
const ray = new Raycaster(), from = new Vector2();
const at = ({ offsetX, offsetY }: MouseEvent) => {
  ray.setFromCamera(new Vector2(offsetX / canvas.clientWidth * 2 - 1, 1 - offsetY / canvas.clientHeight * 2), camera);
  return places.filter(here).map(place => ({ place, hit: ray.intersectObjects([place.person!.root, place.device])[0] })).filter(({ hit }) => hit).sort((a, b) => a.hit.distance - b.hit.distance)[0]?.place;
};
canvas.addEventListener('pointerdown', event => from.set(event.offsetX, event.offsetY));
canvas.addEventListener('click', event => { const place = at(event); if (place && from.distanceTo(new Vector2(event.offsetX, event.offsetY)) < 6) choose(place); });
canvas.addEventListener('pointermove', event => { if (event.pointerType === 'mouse') canvas.style.cursor = at(event) ? 'pointer' : ''; });

tell();
let last = performance.now();
renderer.setAnimationLoop(now => {
  const real = Math.min(0.1, (now - last) / 1000), passed = story.stopped ? 0 : real * speed; last = now;
  for (let left = passed; left > 0; left -= 0.03) tick(Math.min(left, 0.03));
  for (const { person, waited } of places) if (person) { person.waiting = waited; person.update(passed, clock.now); }
  show(); told();
  director.update(chosen, real * speed);
  renderer.render(scene, camera); pages.render(scene, camera);
});
