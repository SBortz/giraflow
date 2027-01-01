import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { checkModel } from '../src/shared/check-model.js';
import { createSchemaCheck } from '../src/shared/check-schema.js';
import { checkWireframes } from '../src/shared/check-wireframes.js';
import { feedbackFor, jsonErrorAt } from '../src/shared/feedback.js';
import { readWireframes } from '../src/server/read-wireframes.js';
import { Workspace } from '../src/server/workspace.js';
import { folderWith, text } from './helpers.js';

const checkSchema = createSchemaCheck(JSON.parse(fs.readFileSync('../giraflow.schema.json', 'utf-8')));
const shop = {
  name: 'Shop',
  timeline: [
    { type: 'state', name: 'Cart', tick: 10, sourcedFrom: ['Added'], example: { items: [{ name: 'Pen' }, { name: 'Ink', note: 'blue' }], total: 0, gifts: [] } },
    { type: 'actor', name: 'Guest', tick: 20, readsView: ['Cart'], sendsCommand: 'Add', wireframes: ['a.html'] },
    { type: 'command', name: 'Add', tick: 30, example: { item: { id: 7 } } },
    { type: 'event', name: 'Added', tick: 40, producedBy: 'Add-30', example: { id: 7 } },
  ],
};
const HEAD = '<meta name="viewport" content="width=390">';
const messages = (html: string | null, model: unknown = shop) => checkWireframes(model, new Map([['a.html', html]])).map(p => p.message);

describe('wireframes', () => {
  it('has nothing to say about one that fits', () => {
    expect(
      messages(`<html><head>${HEAD}<style>a[data-show="no"] { color: red }</style></head><body>
        <!-- <b data-show="nothing"></b> -->
        <img src="logo.png"><br>
        <ul><li data-each="items"><b data-show="name"></b> <i data-show='note'></i> <u data-show=total></u></li></ul>
        <p data-each="gifts"><b data-show="whatever"></b></p>
        <p data-show="items.0.name"></p>
        <input data-input="item.id"/>
        <button data-command="Add">Add</button></body></html>`)
    ).toEqual([]);
  });

  it('says what the view and the command do not have', () => {
    const found = messages(`${HEAD}<p data-show="sum"></p><p data-show="sum"></p><ul data-each="things"><li data-show="x"></li></ul>
      <li data-each="items"></li><b data-show="name"></b><input data-input="count"><a data-command="Remove"></a>`);
    expect(found).toHaveLength(6);
    expect(found[0]).toContain('"sum" is not in the example of Cart');
    expect(found[1]).toContain('"things"');
    // Outside of the list, there is no name
    expect(found[2]).toContain('"name"');
    expect(found[3]).toContain('there is no such command');
    expect(found[4]).toContain('data-command="Add"');
    expect(found[5]).toContain('data-input="count" is not in the example of Add');
  });

  it('says that a file is missing, what it is for, and what comes from elsewhere', () => {
    expect(messages(null)).toEqual(['There is no such file']);
    const found = messages('<script src="https://cdn.example.com/x.js"></script><button data-command="Add"></button>');
    expect(found).toHaveLength(3);
    expect(found[0]).toContain('viewport');
    expect(found[1]).toContain('cdn.example.com');
    expect(found[2]).toContain('Scripts do not run');
    expect(messages(`${HEAD}<script type="module" src="/lib/wired-elements.js"></script><button data-command="Add"></button>`)).toEqual([]);
    expect(messages(`${HEAD}<button data-command="Add" onclick="go()"></button>`)[0]).toContain('Scripts do not run');
  });

  it('has nothing to say about the examples', () => {
    const folder = '../example-giraflows/';
    for (const file of fs.readdirSync(folder).filter(f => f.endsWith('.giraflow.json'))) {
      const model = JSON.parse(fs.readFileSync(folder + file, 'utf-8'));
      expect(checkWireframes(model, readWireframes(folder + file.replace('.json', ''), model)), file).toEqual([]);
    }
  });
});

it('finds events in scenarios that do not exist, elements that are there twice, and views that come too late', () => {
  const [cart, guest, add, added] = shop.timeline;
  const steps = [{ type: 'events-only', events: [{ event: 'Aded' }] }, { type: 'command', when: {}, produces: [{ event: 'Added' }] }];
  const view = [{ given: { event: 'Gone' }, then: {} }, { given: [{ event: 'Added' }, { event: 'Lost' }], then: {} }];
  const model = {
    timeline: [{ ...cart, tick: 25 }, guest, add, added, { ...added }],
    specifications: [
      { type: 'command', name: 'Add', scenarios: [{ name: 'S', steps }] },
      { type: 'state', name: 'Cart', scenarios: [{ name: 'T', steps: view }] },
    ],
  };
  expect(checkModel(model).map(p => p.message)).toEqual([
    'There is no event "Aded" in the timeline. Did you mean "Added"?',
    'There is no event "Gone" in the timeline.',
    'There is no event "Lost" in the timeline.',
    'This event is there twice at @40',
    'Cart is only there from @25, after it is read here',
  ]);
});

describe('the feedback', () => {
  const say = (raw: string, files = new Map<string, string | null>()) => feedbackFor('shop.giraflow.json', raw, checkSchema, files);

  it('says where the JSON is broken', () => {
    expect(say('{\n  "name": "Shop",\n  "timeline": [,]\n}')).toContain('This is no JSON from line 3, column 16 on');
    const right = text(shop);
    // Wherever something is too much or missing. The place can only be there or a little later, never before
    for (let i = 0; i < right.length; i += 7) {
      for (const broken of [`${right.slice(0, i)}#${right.slice(i)}`, right.slice(0, i), `${right.slice(0, i)}${right.slice(i + 1)}`]) {
        let isBroken = false;
        try {
          JSON.parse(broken);
        } catch {
          isBroken = true;
        }
        if (isBroken) expect(jsonErrorAt(broken), broken.slice(i - 20, i + 5)).toBeLessThanOrEqual(broken.length);
        else expect(jsonErrorAt(broken)).toBe(broken.length);
      }
    }
  });

  it('separates what is wrong from what is only not there yet', () => {
    const wrong = say(text({ ...shop, timeline: [{ type: 'state', name: 'Cart', tick: 1 }, ...shop.timeline.slice(1)] }), new Map([['a.html', null]]));
    expect(wrong).toMatch(/## Errors[\s\S]*Cart @1: "sourcedFrom" is missing[\s\S]*## Hints[\s\S]*Guest @20, a.html: There is no such file[\s\S]*## Still open[\s\S]*Commands without a scenario: Add/);
    const open = say(text(shop), new Map([['a.html', `${HEAD}<button data-command="Add"></button>`]]));
    expect(open).toContain('Checked: 4 elements, the last one @40');
    expect(open).not.toMatch(/## (Errors|Hints)/);
  });

  it('asks the questions of the Information Completeness Check', () => {
    const asked = text(shop).replace('"timeline": [', '"timeline": [{"type":"event","name":"Opened","tick":1,"system":"Door","example":{"door":"North"}},{"type":"state","name":"Doors","tick":2,"sourcedFrom":["Opened"],"example":{"guard":"Kim"}},');
    expect(say(asked)).toMatch(/## Information Completeness Check[\s\S]*Doors @2: Where does "guard" come from/);
    expect(say(asked.replace('"guard":"Kim"', '"door":"North"').replace('"total": 0', '"total": 0, "note": ""').replace(/\{\s*"name": "(Pen|Ink)"[^}]*\}/g, '{}'))).not.toContain('## Information Completeness Check');
  });

  it('is written next to the model after every change, also of a wireframe, and is no change itself', async () => {
    const folder = folderWith({ 'shop.giraflow.json': text(shop) });
    const workspace = new Workspace(folder);
    workspace.open(path.join(folder, 'shop.giraflow.json'));
    const feedback = () => fs.readFileSync(path.join(folder, 'shop.giraflow/feedback.md'), 'utf-8');
    expect(feedback()).toContain('There is no such file');
    const changes: string[] = [];
    workspace.onChange(change => changes.push(change));

    fs.writeFileSync(path.join(folder, 'shop.giraflow/a.html'), `${HEAD}<button data-command="Add"></button>`);
    await vi.waitFor(() => expect(feedback()).not.toContain('## Hints'), 4000);
    fs.writeFileSync(path.join(folder, 'shop.giraflow.json'), '{ "name": ');
    await vi.waitFor(() => expect(feedback()).toContain('no JSON'), 4000);
    await new Promise(resolve => setTimeout(resolve, 400));
    expect(changes).toEqual(['wireframe', 'model']);
    workspace.close();
  });
});
