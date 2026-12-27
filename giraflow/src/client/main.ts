import { mount } from 'svelte';
import App from './App.svelte';
import { modelStore, triggerWireframeReload } from './stores/model.svelte';
import './styles/global.css';

let wasLost = false;

function listen() {
  const events = new EventSource('/events');

  events.onmessage = event => {
    void modelStore.fetchFile();
    if (event.data === 'wireframe-reload') triggerWireframeReload();
  };
  events.onopen = () => {
    // Something may have changed while nobody was listening
    if (wasLost) {
      void modelStore.fetchFile();
      triggerWireframeReload();
    }
    wasLost = false;
  };
  events.onerror = () => {
    wasLost = true;
    modelStore.notice = 'Connection lost. Is giraflow still running?';
    // Otherwise the browser tries again by itself
    if (events.readyState === EventSource.CLOSED) {
      events.close();
      setTimeout(listen, 3000);
    }
  };
}

modelStore.loadExpandAllFromStorage();
void modelStore.fetchFile();
listen();

addEventListener('beforeunload', event => {
  if (modelStore.hasUnsaved) event.preventDefault();
});

export default mount(App, { target: document.getElementById('app')! });
