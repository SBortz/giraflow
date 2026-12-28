import * as fs from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { checkModel } from '../src/shared/check-model.js';
import { createSchemaCheck } from '../src/shared/check-schema.js';

const schema = JSON.parse(fs.readFileSync('../giraflow.schema.json', 'utf-8'));
const checkSchema = createSchemaCheck(schema);
const examples = fs.readdirSync('../example-giraflows').filter(f => f.endsWith('.json'));
const example = (file: string) => JSON.parse(fs.readFileSync(`../example-giraflows/${file}`, 'utf-8'));

const command = (name: string, tick: number) => ({ type: 'command', name, tick });
const event = (name: string, tick: number, more = {}) => ({ type: 'event', name, tick, ...more });
const state = (name: string, tick: number, sourcedFrom: string[]) => ({ type: 'state', name, tick, sourcedFrom });
const hints = (timeline: unknown[], specifications: unknown[] = []) =>
  checkModel({ name: 'M', timeline, specifications }).map(({ label, message }) => `${label}: ${message}`);

describe('checkModel', () => {
  it.each(examples)('has nothing to say about %s', file => {
    expect(checkModel(example(file))).toEqual([]);
    expect(checkSchema(example(file))).toEqual([]);
  });

  it('finds names that do not exist, once each, and what may be meant', () => {
    const origin = { system: 'Shop' };
    expect(
      hints([
        event('OrderPlaced', 1, origin),
        state('Orders', 2, ['OrderPlacd', 'Unheard']),
        state('Orders', 3, ['OrderPlacd']),
        { type: 'actor', name: 'A', tick: 4, readsView: ['Orders', 'orders'], sendsCommand: 'Ship' },
        command('ShipOrder', 5),
        event('OrderShipped', 6, { producedBy: 'ShipOrder' }),
        event('OrderShipped', 7, { producedBy: 'ShipOrder-5' }),
      ], [{ type: 'state', name: 'Oders', scenarios: [] }])
    ).toEqual([
      'Orders @2: There is no event "OrderPlacd" in the timeline. Did you mean "OrderPlaced"? It is used 2 times',
      'Orders @2: There is no event "Unheard" in the timeline.',
      'A @4: There is no view "orders" in the timeline. Did you mean "Orders"?',
      'A @4: There is no command "Ship" in the timeline.',
      'OrderShipped @6: There is no command "ShipOrder" in the timeline. Did you mean "ShipOrder-5"?',
      'Oders: There is no view "Oders" in the timeline. Did you mean "Orders"?',
      'ShipOrder @5: Nobody sends this command',
    ]);
  });

  it('finds commands without an event, events without an origin, and results before their cause', () => {
    expect(
      hints([
        event('Early', 1, { producedBy: 'Do-5' }),
        { type: 'actor', name: 'A', tick: 4, readsView: [], sendsCommand: 'Do' },
        command('Do', 5),
        command('Nothing', 6),
        command('Nothing', 7),
        event('Sudden', 8),
        event('Sudden', 9),
        event('External', 10, { system: 'Bank' }),
      ])
    ).toEqual([
      'Early @1: This is before Do @5, which leads to it',
      'Nothing @6: No event comes from this command',
      'Nothing @6: Nobody sends this command',
      'Sudden @8: Where does this event come from? "producedBy" names a command, "system" another system',
    ]);
  });

  it('is fast with a large model full of wrong names', () => {
    const timeline = Array.from({ length: 1000 }, (_, i) => [
      command(`Command${i}`, i),
      event(`Event${i}`, i, { producedBy: `Comand${i}-${i}` }),
    ]).flat();
    const start = performance.now();
    expect(hints(timeline).length).toBeGreaterThan(1000);
    expect(performance.now() - start).toBeLessThan(3000);
  });
});

describe('the schema check', () => {
  const messages = (json: unknown) => checkSchema(json).map(({ path, message }) => `${path.join('.')}: ${message}`);

  it('only says what is wrong with an element as what it claims to be', () => {
    const timeline = [
      { type: 'state', name: 'S', tick: 3, sourceFrom: ['E'] },
      { type: 'evnt', name: 'E', tick: 2 },
      { type: 'actor', name: 'A', tick: 4, readsView: 7 },
    ];
    const steps = [{ type: 'command', when: 1 }];
    const specifications = [{ name: 'C', type: 'command', scenarios: [{ name: 's', steps }] }];
    expect(messages({ name: 'x', version: '1', timeline, specifications })).toEqual([
      'version: "version" has to be like 1.0.0',
      'timeline.0: "sourcedFrom" is missing',
      'timeline.0.sourceFrom: "sourceFrom" is not known here',
      'timeline.1.type: "type" has to be one of: event, state, actor, command, chapter',
      'timeline.2.readsView: "readsView" has to be a string or a list',
      'specifications.0.scenarios.0.steps.0: "produces" is missing',
    ]);
  });

  // Several thousand variants, so it takes longer when the computer is busy
  it('accepts exactly what the schema accepts', { timeout: 30_000 }, () => {
    const require = createRequire(import.meta.url);
    const ajv = new (require('ajv/dist/2020.js').default)();
    require('ajv-formats').default(ajv);
    const original = ajv.compile(schema);

    const root = example('simple-todo-app.giraflow.json');
    let accepted = 0;
    let refused = 0;
    const spoil = (place: any) => {
      for (const key of [...Object.keys(place), 'more']) {
        const right = place[key];
        for (const value of [undefined, null, 5, 'command', 'state', [], {}, [{ event: 'E' }]]) {
          place[key] = value;
          const json = JSON.parse(JSON.stringify(root));
          const fits = original(json);
          fits ? accepted++ : refused++;
          expect(checkSchema(json).length === 0, `${key} = ${JSON.stringify(value)}`).toBe(fits);
        }
        if (right === undefined) delete place[key];
        else place[key] = right;
        const isFar = Array.isArray(place) && Number(key) >= 4;
        if (typeof right === 'object' && right !== null && !isFar) spoil(right);
      }
    };
    spoil(root);
    expect(Math.min(accepted, refused)).toBeGreaterThan(50);
  });
});
