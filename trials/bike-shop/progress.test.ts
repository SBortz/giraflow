import { it, expect } from 'vitest';
import { createEventStore, InMemoryStorage } from 'boundlessdb/browser';
import { commands, views, consistency } from './src/application';
import model from './model.giraflow.json';
it('checks each implemented timeline step in order', async () => {
  const store = createEventStore({ storage: new InMemoryStorage(), consistency });
  const events: any[] = [];
  for (const step of model.timeline) {
    if (step.type === 'command') {
      if (!commands[step.name]) break;
      events.push(...(await store.execute(commands[step.name](step.example))).events);
    }
    if (step.type === 'event') expect(events.at(-1)).toMatchObject({ type: step.name, data: step.example });
    if (step.type === 'state' && views[step.name]) {
      const v = views[step.name];
      expect(events.reduce((s, e) => v.evolve(s, e), v.init())).toEqual(step.example);
    }
  }
});

it('keeps simultaneous repairs and their quotes separate', async () => {
  const store = createEventStore({ storage: new InMemoryStorage(), consistency });
  const run = async (name: string, data: object) => (await store.execute(commands[name](data))).events[0];
  const bike = { customer: 'Mia', bike: 'Blue bike', problem: 'Flat', price: 60.1 };
  const first = await run('CheckInBike', bike);
  const second = await run('CheckInBike', { ...bike, price: 10 });
  const a = { repair: 'R-1' },
    b = { repair: 'R-2' };
  const quote = await run('ReportExtraCost', { ...a, extra: 10.2, reason: 'Chain' });
  await expect(run('FinishRepair', a)).rejects.toThrow('The customer has not answered yet');
  await expect(run('AcceptExtraCost', b)).rejects.toThrow('No quote awaiting approval');
  const finished = await run('FinishRepair', b);
  const accepted = await run('AcceptExtraCost', a);
  expect(accepted.data).toEqual({ ...a, total: 70.3 });
  const v = views.Workbench;
  const project = (...events: any[]) => events.reduce((s, e) => v.evolve(s, e), v.init());
  expect(project(first, second, quote, finished).waiting[0].problem).toBe('Flat');
  expect(project(first, second, quote, finished, accepted)).toEqual({
    waiting: [{ ...a, customer: 'Mia', bike: 'Blue bike', problem: 'Flat, Chain' }],
  });
  await expect(run('AcceptExtraCost', a)).rejects.toThrow('No quote awaiting approval');
  await expect(run('FinishRepair', b)).rejects.toThrow('No open repair');
});
