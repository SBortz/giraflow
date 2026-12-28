import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'test/browser',
  workers: 2,
  // Otherwise the browser cannot write file names with an ä where the system is set to plain ASCII
  use: { launchOptions: { env: { ...(process.env as Record<string, string>), LC_ALL: 'C.UTF-8' } } },
  webServer: {
    // The web version. The tests start the local version themselves, one for each folder with models
    command: 'npm run copy-assets && npx vite --mode public --port 4329 --strictPort',
    url: 'http://localhost:4329/app',
  },
});
