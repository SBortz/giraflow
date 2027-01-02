import { defineConfig } from 'vite';

/** Two pages: the application, and the scene in which you can watch it being used */
export default defineConfig({ build: { rolldownOptions: { input: ['index.html', 'scene.html'] } } });
