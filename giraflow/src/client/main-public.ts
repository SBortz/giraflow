import { mount } from 'svelte';
import App from './App.svelte';
import { modelStore } from './stores/model.svelte';
import './lib/theme';
import './styles/fonts.css';
import './styles/global.css';

modelStore.openPublic();
void modelStore.findFolderBefore();

// A folder can also be dropped here. Without this, the browser would leave the page for whatever is dropped
addEventListener('dragover', event => {
  if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
});
addEventListener('drop', event => {
  const item = event.dataTransfer?.items[0] as (DataTransferItem & { getAsFileSystemHandle?(): Promise<FileSystemHandle | null> }) | undefined;
  if (item?.kind !== 'file') return;
  event.preventDefault();
  void item.getAsFileSystemHandle?.().then(handle => {
    if (handle?.kind === 'directory') return modelStore.openFolder(handle as FileSystemDirectoryHandle);
  });
});

// The models are kept with every change, but text of wireframes only when it is applied
addEventListener('beforeunload', event => {
  if (modelStore.hasUnsaved) event.preventDefault();
});

export default mount(App, { target: document.getElementById('app')! });
