import { mount } from 'svelte';
import App from './App.svelte';
import { modelStore } from './stores/model.svelte';
import './styles/global.css';

modelStore.openPublic();
modelStore.loadExpandAllFromStorage();

// The models are kept with every change, but text of wireframes only when it is applied
addEventListener('beforeunload', event => {
  if (modelStore.hasUnsaved) event.preventDefault();
});

export default mount(App, { target: document.getElementById('app')! });
