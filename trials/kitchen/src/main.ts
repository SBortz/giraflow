/** The whole kitchen in one browser page. Every actor sees only their own page. What has happened is kept in this browser */
import { createEventStore, InMemoryStorage } from 'boundlessdb/browser';
import { consistency, Refused, type KitchenEvent } from './events';
import { commands, fold, views } from './kitchen';
import { page as assembly } from './pages/finish-burger';
import { page as grill } from './pages/grill-patties';
import { page as counter } from './pages/hand-over-order';
import { page as guest } from './pages/place-order';

const KEY = 'kitchen', store = createEventStore({ storage: new InMemoryStorage(), consistency });
const stations = [
  { name: 'Guest', page: guest, view: null },
  { name: 'Grill', page: grill, view: views.GrillBoard },
  { name: 'Assembly', page: assembly, view: views.AssemblyBoard },
  { name: 'Counter', page: counter, view: views.CounterBoard },
];
const kept: KitchenEvent[] = JSON.parse(localStorage.getItem(KEY) ?? '[]');
if (kept.length > 0) await store.append(kept as any, null);

const root = document.querySelector('#stations')!;
root.innerHTML = stations.map(({ name }) => `<section class="station" aria-label="${name}"><div class="page"></div><p class="says" role="status"></p></section>`).join('');
/** What stands there already. Only what has changed is drawn again, so that nobody loses what they are typing */
const shown: string[] = [];
async function show() {
  const { events } = await store.all<KitchenEvent>().read(), happened = events.map(({ type, data }) => ({ type, data }) as KitchenEvent);
  localStorage.setItem(KEY, JSON.stringify(happened));
  stations.forEach(({ page, view }, i) => { const place = root.children[i].querySelector('.page')!, html = page(view && fold(view as any, happened)); if (shown[i] !== html) place.innerHTML = shown[i] = html; });
}
root.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.target as HTMLFormElement, says = form.closest('.station')!.querySelector('.says')!, data: Record<string, unknown> = {};
  for (const input of form.querySelectorAll<HTMLInputElement>('input[name]')) data[input.name] = input.type === 'number' || 'number' in input.dataset ? Number(input.value) : input.value;
  try { await store.execute((commands as any)[form.dataset.command!](data)); says.textContent = ''; form.reset(); }
  catch (error) { if (!(error instanceof Refused)) throw error; says.textContent = error.message; }
  await show();
});
await show();
