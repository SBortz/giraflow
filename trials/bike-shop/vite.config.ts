import { defineConfig } from 'vite';

/** The film with the timeline, and the place. The place is a page of its own, so that it can begin anywhere in the story */
export default defineConfig({ build: { rolldownOptions: { input: ['index.html', 'place.html', 'shop.html'] } } });
