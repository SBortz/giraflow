import { defineConfig } from 'vite';

/** The application, and the page in which you can watch it being used. The place is a page of its own, so that it can begin anywhere in the story */
export default defineConfig({ build: { rolldownOptions: { input: ['index.html', 'scene.html', 'place.html'] } } });
