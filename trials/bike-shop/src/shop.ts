import './kit/pages.css';
import './pages.css';
import './shop.css';
import { send, states, happened } from './kit/app';
import { pages, views } from './application';
import { text } from './pages/text';

const owner = document.querySelector('#owner')!;
const mechanic = document.querySelector('#mechanic')!;
const customer = document.querySelector('#customer')!;
owner.innerHTML = pages.Owner!({});
let current = '';
function render() {
  const jobs = happened.filter((e) => e.type === 'BikeCheckedIn').map((e) => e.data);
  const waiting = states.Workbench.waiting;
  // Keep an unfinished quote when a different station sends a command.
  const drafts = new Map(
    Array.from(mechanic.querySelectorAll('details'), (details) => [
      details.querySelector<HTMLInputElement>('[name=repair]')!.value,
      details,
    ]),
  );
  mechanic.innerHTML = '<h2>Waiting</h2>';
  if (!waiting.length) mechanic.innerHTML += '<p>No bikes waiting</p>';
  for (const row of waiting) {
    const see = { Workbench: { waiting: [row] } };
    const events = happened.filter((e) => e.data.repair === row.repair);
    const card = document.createElement('article');
    card.innerHTML = pages['Mechanic/FinishRepair']!(see);
    card.querySelector('h2')!.remove();
    if (!events.some((e) => e.type === 'ExtraCostReported')) {
      const details = document.createElement('details');
      details.innerHTML = '<summary>It costs more</summary>' + pages['Mechanic/ReportExtraCost']!(see);
      details.querySelector('h2')!.remove();
      card.append(drafts.get(row.repair) ?? details);
    } else
      card.insertAdjacentHTML(
        'beforeend',
        events.some((e) => e.type === 'ExtraCostAccepted')
          ? '<small>Extra cost approved</small>'
          : '<small>Waiting for approval</small>',
      );
    mechanic.append(card);
  }
  if (!jobs.length) {
    customer.innerHTML = '<h2>Repair status</h2><p>Waiting for check-in</p>';
    return;
  }
  const events = happened.filter((e) => e.data.repair === current);
  const project = (name: string) =>
    events.reduce((s, e) => views[name].evolve(s, e as any), views[name].init());
  const quote = events.at(-1)?.type === 'ExtraCostReported';
  customer.innerHTML =
    '<label>Repair<select>' +
    jobs
      .map(
        (j) =>
          `<option value="${j.repair}" ${j.repair === current ? 'selected' : ''}>${j.repair} · ${text(j.customer)}</option>`,
      )
      .join('') +
    '</select></label>' +
    (quote
      ? pages['Customer/AcceptExtraCost']!({ PriceQuestion: project('PriceQuestion') })
      : pages['Customer/RepairStatus']!({ RepairStatus: project('RepairStatus') }));
}
customer.addEventListener('change', (e) => {
  current = (e.target as HTMLSelectElement).value;
  render();
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target as HTMLFormElement;
  const button = form.querySelector('button')!;
  if (button.disabled) return;
  button.disabled = true;
  const data: Record<string, string | number> = {};
  form
    .querySelectorAll('input')
    .forEach((i) => (data[i.name] = i.type === 'number' ? i.valueAsNumber : i.value));
  form.querySelector('[role=alert]')?.remove();
  try {
    const error = await send(form.dataset.command!, data);
    if (error) {
      form.insertAdjacentHTML('beforeend', '<p role="alert">' + text(error) + '</p>');
      return;
    }
    current = happened.at(-1)!.data.repair;
    form.reset();
    render();
  } finally {
    button.disabled = false;
  }
});
render();
