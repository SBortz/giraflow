import * as fs from 'node:fs';
import * as path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Workspace } from '../src/server/workspace.js';
import { folderWith, order, replaceFile, text } from './helpers.js';

const FILE = 'order.giraflow.json';
let workspace: Workspace;

function open(files: Record<string, string> = { [FILE]: text(order) }, name = FILE): string {
  const folder = folderWith(files);
  workspace = new Workspace(folder);
  workspace.open(path.join(folder, name));
  return folder;
}
const read = (folder: string, name = FILE) => fs.readFileSync(path.join(folder, name), 'utf-8');

afterEach(() => workspace.close());

describe('changes on the disk', () => {
  it('sees every change, also when the file is replaced by a new one', async () => {
    const file = path.join(open(), FILE);
    for (const name of ['first', 'second', 'third']) {
      replaceFile(file, text({ ...order, name }));
      await vi.waitFor(() => expect(workspace.file!.model!.name).toBe(name), 3000);
    }
    fs.writeFileSync(file, text({ ...order, name: 'written into it' }));
    await vi.waitFor(() => expect(workspace.file!.model!.name).toBe('written into it'), 3000);
  });

  it('sees changes of the file that was chosen last', async () => {
    const folder = open({ [FILE]: text(order), 'b.giraflow.json': text({ ...order, name: 'B' }) });
    workspace.select('b.giraflow.json');
    expect(workspace.file!.model!.name).toBe('B');
    replaceFile(path.join(folder, 'b.giraflow.json'), text({ ...order, name: 'B2' }));
    await vi.waitFor(() => expect(workspace.file!.model!.name).toBe('B2'), 3000);
  });

  it('shows the last good state while the text is broken, and the text as it is', async () => {
    const file = path.join(open(), FILE);
    fs.writeFileSync(file, '{ "name": ');
    await vi.waitFor(() => expect(workspace.file!.error).toMatch(/JSON/), 3000);
    expect(workspace.file).toMatchObject({ raw: '{ "name": ', model: { name: 'Order' } });
  });

  it('says that the file is gone, and goes on when it is back', async () => {
    const file = path.join(open(), FILE);
    fs.rmSync(file);
    await vi.waitFor(() => expect(workspace.file!.error).toMatch(/gone/), 3000);
    fs.writeFileSync(file, text({ ...order, name: 'back' }));
    await vi.waitFor(() => expect(workspace.file).toMatchObject({ error: null, model: { name: 'back' } }), 3000);
  });

  it('reports a wireframe, but not slices.json, which it writes itself', async () => {
    const folder = open({ [FILE]: text(order), 'order.giraflow/wireframes/a.html': 'a' });
    const changes: string[] = [];
    workspace.onChange(change => changes.push(change));
    await new Promise(resolve => setTimeout(resolve, 300));
    expect(changes).toEqual([]);
    fs.writeFileSync(path.join(folder, 'order.giraflow/wireframes/a.html'), 'b');
    await vi.waitFor(() => expect(changes).toEqual(['wireframe']), 3000);
  });
});

describe('save', () => {
  it('writes the text exactly as it is', () => {
    const folder = open();
    const raw = '{"name":"Küche 🦒",   "timeline":[]}';
    expect(workspace.save(FILE, raw, workspace.file!.version).saved).toBe(true);
    expect(read(folder)).toBe(raw);
  });

  it('keeps the line ends and the byte order mark of the file', () => {
    const folder = open({ [FILE]: '﻿' + text(order).replaceAll('\n', '\r\n') });
    expect(workspace.file!.raw).toBe(text(order));
    const changed = text({ ...order, name: 'New' });
    workspace.save(FILE, changed, workspace.file!.version);
    expect(read(folder)).toBe('﻿' + changed.replaceAll('\n', '\r\n'));
  });

  it('does not overwrite what the sender has not seen', () => {
    const folder = open();
    const { version } = workspace.file!;
    const theirs = text({ ...order, name: 'Theirs' });
    fs.writeFileSync(path.join(folder, FILE), theirs);

    const result = workspace.save(FILE, text({ ...order, name: 'Mine' }), version);
    expect(result).toMatchObject({ saved: false, conflict: { raw: theirs } });
    expect(read(folder)).toBe(theirs);

    // Seen and decided
    const again = workspace.save(FILE, '{"timeline":[]}', (result as any).conflict.version);
    expect(again.saved).toBe(true);
  });

  it('refuses text that is not JSON', () => {
    const folder = open();
    expect(() => workspace.save(FILE, '{', workspace.file!.version)).toThrow(/JSON/);
    expect(read(folder)).toBe(text(order));
  });
});

describe('names from the browser', () => {
  it('only opens models in the folder', () => {
    const folder = open({ [FILE]: text(order), '.env': 'SECRET=1', 'sub/x.giraflow.json': text(order) });
    for (const name of ['.env', '../x.giraflow.json', 'sub/x.giraflow.json', path.join(folder, FILE), '']) {
      expect(() => workspace.select(name)).toThrow(/Not a model/);
    }
    expect(workspace.file!.watchedFile).toBe(FILE);
  });

  it('does not leave the folder of the wireframes', () => {
    open();
    for (const name of ['../.env', '..', '/etc/passwd', 'a/../../x.html', 'a\0.html']) {
      expect(workspace.assetPath(name)).toBeNull();
    }
    expect(workspace.assetPath('wireframes/a.html')).toMatch(/order\.giraflow\/wireframes\/a\.html$/);
  });

  it('only gives out attachments that the model refers to', () => {
    const state = { type: 'state', name: 'S', tick: 1, sourcedFrom: [] };
    const attachments = [
      { type: 'image', label: 'a', path: './pictures/a.png' },
      { type: 'file', label: 'b', path: '../outside.txt' },
    ];
    open({ [FILE]: text({ name: 'x', timeline: [{ ...state, attachments }] }), '.env': 'SECRET=1' });
    expect(workspace.attachmentPath('pictures/a.png')).toMatch(/pictures\/a\.png$/);
    expect(workspace.attachmentPath('.env')).toBeNull();
    expect(workspace.attachmentPath('../outside.txt')).toBeNull();
  });
});

describe('create', () => {
  it('makes a file name from any language and never replaces a file', () => {
    const folder = open();
    expect(workspace.create('Küche & Bar 2')).toBe('küche-bar-2.giraflow.json');
    expect(JSON.parse(read(folder, 'küche-bar-2.giraflow.json')).name).toBe('Küche & Bar 2');
    expect(() => workspace.create('Order')).toThrow(/already exists/);
    expect(read(folder)).toBe(text(order));
    expect(() => workspace.create('../..')).toThrow(/letter/);
  });

  it('does not replace a wireframe that the browser did not know', () => {
    const folder = open({ [FILE]: text(order), 'order.giraflow/wireframes/a.html': 'theirs' });
    expect(() => workspace.saveWireframe('wireframes/a.html', 'mine', true)).toThrow(/exists/);
    workspace.saveWireframe('wireframes/new.html', 'mine', true);
    expect(read(folder, 'order.giraflow/wireframes/a.html')).toBe('theirs');
    expect(read(folder, 'order.giraflow/wireframes/new.html')).toBe('mine');
  });
});
