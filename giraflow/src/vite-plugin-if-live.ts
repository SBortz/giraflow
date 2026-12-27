/**
 * Development with Vite: the same files, watching and saving as in the installed version
 */

import * as path from 'node:path';
import type { Plugin } from 'vite';
import { createApi } from './server/api.js';
import { findGiraflowFiles } from './server/file-selector.js';
import { Workspace } from './server/workspace.js';

export function ifLivePlugin(): Plugin {
  return {
    name: 'if-live',
    configureServer(vite) {
      // Wireframes run in a sandbox, which counts as another origin. They need the sketched elements from here
      vite.middlewares.use('/lib', (_req, res, next) => {
        res.setHeader('Access-Control-Allow-Origin', '*');
        next();
      });
      if (vite.config.mode === 'public') {
        vite.middlewares.use((req, _res, next) => {
          if (req.url === '/' || req.url === '/index.html' || req.url?.startsWith('/app')) {
            req.url = '/index-public.html';
          }
          next();
        });
        return;
      }

      // The file from the command line (see dev-cli.ts), or the first one here
      const file = process.env.IF_FILE ?? findGiraflowFiles()[0];
      const workspace = new Workspace(file ? path.dirname(path.resolve(file)) : process.cwd());
      if (file) workspace.open(file);
      const api = createApi(workspace, false);
      vite.middlewares.use(async (req, res, next) => {
        if (!(await api.handle(req, res))) next();
      });
      vite.httpServer?.on('close', () => {
        api.close();
        workspace.close();
      });
    },
  };
}
