/**
 * A model inside of another page: <iframe src="https://giraflow.dev/embed?model=https://.../shop.giraflow.json">
 * Only the timeline and the story. It opens nothing of what somebody keeps in the browser version.
 */
import { mount } from 'svelte';
import Embed from './Embed.svelte';
import { modelStore } from './stores/model.svelte';
import './lib/theme';
import './styles/fonts.css';
import './styles/global.css';

void modelStore.openEmbedded(new URLSearchParams(location.search).get('model') ?? '');

export default mount(Embed, { target: document.getElementById('app')! });
