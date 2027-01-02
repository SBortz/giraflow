import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { folderWith, order, text } from './helpers.js';

const root = path.resolve(import.meta.dirname, '..');
function giraflow(cwd: string, ...args: string[]) {
  const { status, stdout, stderr } = spawnSync(
    path.join(root, 'node_modules/.bin/tsx'),
    [path.join(root, 'src/server/index.ts'), ...args],
    { cwd, encoding: 'utf-8' }
  );
  expect(stderr).not.toMatch(/^\s+at /m); // no stack trace
  return { status, stdout, stderr };
}

describe('giraflow', { timeout: 30_000 }, () => {
  it('says what is wrong with a file', () => {
    const cwd = folderWith({
      'broken.giraflow.json': '{ "name": ',
      'empty.giraflow.json': '{ "name": "x" }',
      'order.giraflow.json': text(order),
    });
    for (const command of [['view', '-v', 'table'], ['generate-slices']]) {
      expect(giraflow(cwd, ...command, 'broken.giraflow.json')).toMatchObject({
        status: 1,
        stderr: expect.stringMatching(/not valid JSON/),
      });
      expect(giraflow(cwd, ...command, 'empty.giraflow.json').stderr).toMatch(/no "timeline"/);
      expect(giraflow(cwd, ...command, 'missing.giraflow.json').stderr).toMatch(/File not found/);
    }
    expect(giraflow(cwd, 'view', '-v', 'nonsense', 'order.giraflow.json').stderr).toMatch(/slice/);
    expect(giraflow(cwd, 'view', '-v', 'table', 'order.giraflow.json').status).toBe(0);
  });

  it('gives hints with --validate, but only errors make it fail', () => {
    const cwd = folderWith({
      'hints.giraflow.json': text(order),
      'wrong.giraflow.json': text({ ...order, timeline: [{ type: 'evnt', name: 'E', tick: 1 }] }),
    });
    const hints = giraflow(cwd, 'view', '-v', 'table', '--validate', 'hints.giraflow.json');
    expect(hints).toMatchObject({ status: 0, stdout: expect.stringMatching(/No event comes from this command/) });
    fs.writeFileSync(path.join(cwd, 'gap.giraflow.json'), text({
      name: 'Gap',
      timeline: [
        { type: 'event', name: 'Opened', tick: 1, system: 'Door', example: { door: 'North' } },
        { type: 'state', name: 'Doors', tick: 2, sourcedFrom: ['Opened'], example: { guard: 'Kim' } },
      ],
    }));
    const gap = giraflow(cwd, 'view', '-v', 'table', '--validate', 'gap.giraflow.json');
    expect(gap).toMatchObject({ status: 0, stdout: expect.stringMatching(/Information Completeness Check, 1 question[\s\S]*Where does "guard" come from/) });
    const wrong = giraflow(cwd, 'view', '-v', 'table', '--validate', 'wrong.giraflow.json');
    expect(wrong).toMatchObject({ status: 1, stdout: expect.stringMatching(/"type" has to be one of/) });
  });

  it('asks nothing in a script', () => {
    const cwd = folderWith({ 'order.giraflow.json': text(order) });
    for (const args of [[], ['-v', 'timeline']]) {
      expect(giraflow(cwd, 'view', ...args, 'order.giraflow.json').stdout).toMatch(/@40\s+ShipOrder/);
    }
  });

  it('does not start on a port that cannot be used', async () => {
    const cwd = folderWith({ 'order.giraflow.json': text(order) });
    expect(giraflow(cwd, '--no-open', '-p', '99999').stderr).toMatch(/not a port/);
    const other = http.createServer().listen(4396, '127.0.0.1');
    await new Promise(resolve => other.once('listening', resolve));
    expect(giraflow(cwd, '--no-open', '-p', '4396').stderr).toMatch(/in use.*--port 4397/);
    other.close();
  });

  it('does not replace files unless told to', () => {
    const name = 'shopping.giraflow.json';
    const cwd = folderWith({ [name]: 'mine' });
    expect(giraflow(cwd, 'copy-example', 'shopping').stderr).toMatch(/exists already/);
    expect(giraflow(cwd, 'create', name).stderr).toMatch(/exists already/);
    expect(fs.readFileSync(path.join(cwd, name), 'utf-8')).toBe('mine');
    expect(giraflow(cwd, 'copy-example', 'shopping', '--force').status).toBe(0);
    expect(fs.readFileSync(path.join(cwd, name), 'utf-8')).toContain('timeline');
  });

  it('begins an application with the model of somebody, and not with the one of the kit', () => {
    const cwd = folderWith({ 'order.giraflow.json': text(order), 'order.giraflow/wireframes/a.html': 'Mine' });
    expect(giraflow(cwd, 'copy-starter', 'order.giraflow.json').status).toBe(0);
    const read = (file: string) => fs.readFileSync(path.join(cwd, 'app', file), 'utf-8');
    expect(JSON.parse(read('model.giraflow.json'))).toEqual(order);
    expect(fs.readdirSync(path.join(cwd, 'app/model.giraflow/wireframes'))).toEqual(['a.html']);
    expect(read('src/application.ts')).toContain('commands: Commands = {}');
    expect(giraflow(cwd, 'copy-starter', 'order.giraflow.json').stderr).toMatch(/app is not empty/);
    expect(giraflow(cwd, 'copy-starter', 'nothing.giraflow.json', 'other').stderr).toMatch(/There is no nothing/);
  });
});
