import * as fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkCompleteness } from '../src/shared/check-completeness.js';
import { newModel } from '../src/shared/new-model.js';
import { readWireframes } from '../src/server/read-wireframes.js';

/** A bike repair shop. Each test takes something away */
const shop = () => ({
  name: 'Bikes',
  timeline: [
    { type: 'actor', name: 'Owner', tick: 10, readsView: [], sendsCommand: 'CheckInBike', wireframes: ['in.html'] },
    { type: 'command', name: 'CheckInBike', tick: 20, example: { customer: 'Mia', price: 60 } },
    { type: 'event', name: 'BikeCheckedIn', tick: 30, producedBy: 'CheckInBike-20', example: { repairId: 'R-1', customer: 'Mia', price: 60, at: '10:15:00' } },
    { type: 'state', name: 'Workbench', tick: 40, sourcedFrom: ['BikeCheckedIn'], example: { waiting: [{ repairId: 'R-1', customer: 'Mia', price: 60 }] } },
    { type: 'actor', name: 'Mechanic', tick: 50, readsView: ['Workbench'], sendsCommand: 'FinishRepair', wireframes: ['bench.html'] },
    { type: 'command', name: 'FinishRepair', tick: 60, example: { repairId: 'R-1', by: 'Mechanic' } },
    { type: 'event', name: 'RepairFinished', tick: 70, producedBy: 'FinishRepair-60', example: { repairId: 'R-1' } },
  ] as Record<string, any>[],
  specifications: [] as unknown[],
});
const pages = () => new Map<string, string | null>([
  ['in.html', '<input data-input="customer"><input data-input="price"><button data-command="CheckInBike">'],
  ['bench.html', '<p data-show="waiting.0.customer"></p><button data-command="FinishRepair">'],
]);
type Shop = ReturnType<typeof shop>;
const ask = (change: (model: Shop, files: Map<string, string | null>) => void = () => {}) => {
  const [model, files] = [shop(), pages()];
  change(model, files);
  return checkCompleteness(model, files).map(({ label, message }) => `${label}: ${message}`);
};

describe('the Information Completeness Check', () => {
  it('has no question if everything comes from somewhere and is used', () => {
    expect(ask()).toEqual([]);
    expect(checkCompleteness(newModel('New'))).toEqual([]);
  });

  it.each(fs.readdirSync('../example-giraflows').filter(f => f.endsWith('.json')).map(f => f.replace('.giraflow.json', '')))('has no question about %s', name => {
    const folder = `../example-giraflows/${name}.giraflow`;
    const model = JSON.parse(fs.readFileSync(`${folder}.json`, 'utf-8'));
    expect(checkCompleteness(model, readWireframes(folder, model))).toEqual([]);
  });

  it('asks where a view has something from', () => {
    expect(ask(m => (m.timeline[3].example.waiting[0].color = 'Blue'))).toEqual([
      'Workbench @40: Where does "color" come from? No event of this view says it',
    ]);
    expect(
      ask(m => {
        m.timeline[3].sourcedFrom.push('RepairFinished');
        m.timeline[3].example.mileage = 1200;
        m.timeline[5].example.mileage = 1300;
        m.timeline[6].example.mileage = 1300;
        m.timeline[5].note = 'The mechanic reads the mileage from the bike';
      })
    ).toEqual(['Workbench @40: "mileage": the events that say this come only later']);
  });

  it('asks where an event has something from, but not about new ids and times', () => {
    expect(ask(m => (m.timeline[2].example.discount = 5))).toEqual([
      'BikeCheckedIn @30: Where does "discount" come from? CheckInBike does not carry it, and nothing before says it',
    ]);
  });

  it('takes a short text that is new as an identity, if others refer to it or the story is not told any further', () => {
    const numbered = (m: Shop) => [2, 3, 5, 6].forEach(i => {
      m.timeline[i] = JSON.parse(JSON.stringify(m.timeline[i]).replaceAll('repairId', 'repair'));
    });
    expect(ask(numbered)).toEqual([]);
    expect(ask(m => (numbered(m), (m.timeline.length = 3)))).toEqual([]);
  });

  it('asks how somebody knows what they send', () => {
    expect(ask(m => delete m.timeline[3].example.waiting[0].repairId)).toEqual([
      'FinishRepair @60: How does Mechanic know "repairId"? Nobody enters it, and no view that Mechanic reads shows it',
    ]);
    expect(ask((_, files) => files.set('in.html', '<input data-input="customer"><button data-command="CheckInBike">'))).toEqual([
      'CheckInBike @20: How does Owner know "price"? Nobody enters it, and no view that Owner reads shows it',
    ]);
  });

  it('asks who needs what is entered', () => {
    expect(ask(m => delete m.timeline[3].example.waiting[0].customer)).toEqual(['CheckInBike @20: Who needs "customer"? No view shows it']);
  });

  it('takes a scenario or a note as an answer', () => {
    const total = (m: Shop) => (m.timeline[3].example.total = 65);
    expect(ask(total)).toHaveLength(1);
    expect(ask(m => (total(m), (m.timeline[3].note = 'The total is the price with tax')))).toEqual([]);
    expect(
      ask(m => {
        total(m);
        m.specifications.push({ type: 'state', name: 'Workbench', scenarios: [{ name: 'With tax', steps: [{ given: { event: 'BikeCheckedIn' }, then: { total: 65 } }] }] });
      })
    ).toEqual([]);
  });

  it('does not ask about what nobody can know yet', () => {
    // No example in the event, a wireframe that is a picture, missing or not connected, and a view without its event
    expect(ask(m => delete m.timeline[2].example)).toEqual([]);
    for (const page of [null, '<input value="60"><button>Check in</button>', '<input value="60"><button data-command="CheckInBike">']) {
      expect(ask((_, files) => files.set('in.html', page))).toEqual([]);
    }
    expect(ask(m => ((m.timeline[0].wireframes = ['in.png']), (m.timeline[3].sourcedFrom = ['Unknown'])))).toEqual([]);
    for (const nonsense of [null, [], { timeline: [null, 3, { type: 'event' }, { type: 'state', name: 'S', tick: 1, example: 4 }] }]) {
      expect(checkCompleteness(nonsense)).toEqual([]);
    }
  });
});
