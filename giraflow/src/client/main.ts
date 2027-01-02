import { mount } from 'svelte';
import App from './App.svelte';
import { modelStore, triggerWireframeReload } from './stores/model.svelte';
import './lib/theme';
import './styles/fonts.css';
import './styles/global.css';

let wasLost = false;

function listen() {
  const events = new EventSource('/events');

  events.onmessage = event => {
    void modelStore.fetchFile();
    const { change, wireframes } = JSON.parse(event.data);
    if (change !== 'wireframe') return;
    triggerWireframeReload();
    modelStore.noteWireframes(wireframes);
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

void modelStore.fetchFile();
listen();

addEventListener('beforeunload', event => {
  if (modelStore.hasUnsaved) event.preventDefault();
});

export default mount(App, { target: document.getElementById('app')! });
