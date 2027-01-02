/**
 * A model inside of another page: <iframe src="https://giraflow.dev/embed?model=https://.../shop.giraflow.json">
 * Only the timeline and the story. It opens nothing of what somebody keeps in the browser version.
 */
import { mount } from 'svelte';
import Embed from './Embed.svelte';
import { hearPage, tellPage } from './lib/steering';
import { modelStore } from './stores/model.svelte';
import './styles/fonts.css';
import './styles/global.css';

const address = new URLSearchParams(location.search).get('model');
// Without an address, the page around it sends the model
if (address || window.parent === window) void modelStore.openEmbedded(address ?? '');
hearPage(({ giraflow, model, wireframes }) => {
  if (giraflow === 'show') modelStore.showSent(model, wireframes);
});

const app = mount(Embed, { target: document.getElementById('app')! });
tellPage('ready');
export default app;
