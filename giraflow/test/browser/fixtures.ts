import { type ChildProcess, spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { type Page, test as base, expect } from '@playwright/test';
import { folderWith } from '../helpers.js';

export { expect };

export interface Local {
  folder: string;
  read(name: string): string;
  stop(): Promise<void>;
  start(): Promise<void>;
}

/** Opens the built local version on a folder with these files. Page errors make the test fail */
export const test = base.extend<{ errors: string[]; view: string | null; chosenView: void; open: (files: Record<string, string>) => Promise<Local> }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
  /** The timeline that somebody has chosen before. Null: opens the page for the first time */
  view: ['vertical', { option: true }],
  chosenView: [
    async ({ page, view }, use) => {
      await page.addInitScript(view => {
        // Wireframes in their sandbox have no storage
        try {
          if (view && window === top) localStorage['giraflow-timeline-view'] ??= view;
        } catch {
          // A file that is opened directly is in a sandbox too
        }
      }, view);
      await use();
    },
    { auto: true },
  ],
  open: async ({ page }, use, testInfo) => {
    const port = 4330 + testInfo.parallelIndex;
    let process: ChildProcess | undefined;
    const stop = async () => {
      if (!process || process.exitCode !== null) return;
      const exited = new Promise(resolve => process!.once('exit', resolve));
      process.kill();
      await exited;
    };
    await use(async files => {
      const folder = folderWith(files);
      const first = Object.keys(files).filter(name => /^[^/]*\.giraflow\.json$/.test(name));
      const start = () =>
        new Promise<void>((resolve, reject) => {
          const cli = path.resolve('dist/server/server/index.js');
          process = spawn('node', [cli, ...first.slice(0, 1), '--no-open', '-p', String(port)], { cwd: folder });
          process.stdout!.on('data', data => String(data).includes('Server:') && resolve());
          process.stderr!.on('data', data => reject(new Error(String(data))));
        });
      await start();
      await page.goto(`http://localhost:${port}/`);
      await expect(page.getByText('Loading...')).toHaveCount(0);
      return { folder, read: name => fs.readFileSync(path.join(folder, name), 'utf-8'), stop, start };
    });
    await stop();
  },
});

export const tab = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
export const editor = (page: Page) => page.locator('.cm-content').first();

/** Replaces the whole text */
export async function write(page: Page, text: string) {
  await editor(page).click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText(text);
}
