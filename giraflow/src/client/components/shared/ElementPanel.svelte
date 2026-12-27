<!-- The details of the selected element, next to the timeline. On a phone in front of it -->
<script lang="ts">
  import type { Connection, TimelineItem } from '../../lib/models';
  import type { TimelineElement } from '../../lib/types';
  import { modelStore } from '../../stores/model.svelte';
  import ElementDetails from './ElementDetails.svelte';

  interface Props {
    element: TimelineElement;
    items: TimelineItem[];
    connections: Connection[];
    onGo: (item: TimelineItem) => void;
    onClose: () => void;
  }

  let { element, items, connections, onGo, onClose }: Props = $props();

  let id = $derived(items.find(i => i.element === element)?.id ?? null);

  /** What the button leads to, in words */
  const alone = {
    state: 'Only what made this view, and who sees it',
    command: 'Only who sends this, and what comes of it',
    event: 'Only where this comes from, and which views show it',
    actor: 'Only what they see and do here',
  };

  function showAlone(isWholeWay: boolean) {
    modelStore.isWholeWay = isWholeWay;
    modelStore.focusId = id;
  }

  const symbols = { event: '●', state: '◆', command: '▶', actor: '○' };
</script>

<aside class="ht-detail-panel">
  <div class="ht-detail-header">
    <div class="ht-detail-title">
      <span class="ht-detail-symbol {element.type}">{symbols[element.type]}</span>
      <span class="ht-detail-name">{element.name}</span>
      <span class="ht-detail-tick">@{element.tick}</span>
    </div>
    <div class="ht-detail-actions">
      <span class="ht-esc-hint">esc</span>
      <button class="ht-detail-close" onclick={onClose} title="Close (Esc)" aria-label="Close">✕</button>
    </div>
  </div>
  <div class="ht-detail-content">
    {#if modelStore.focusId !== id || modelStore.isWholeWay}
      <button class="alone" onclick={() => showAlone(false)}>{alone[element.type]}</button>
    {/if}
    {#if modelStore.focusId !== id || !modelStore.isWholeWay}
      <button class="alone" onclick={() => showAlone(true)}>The whole way that leads here, and on from here</button>
    {/if}
    <ElementDetails element={element} {items} {connections} {onGo} />
  </div>
</aside>

<style>
  .alone {
    width: 100%;
    margin-bottom: 0.4rem;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    background: var(--bg-secondary);
    color: var(--text-command);
    font-family: var(--font-sans);
    font-size: 0.8rem;
    font-weight: 500;
    text-align: left;
    cursor: pointer;
  }

  .alone + :global(:not(.alone)) {
    margin-top: 0.75rem;
  }

  .alone:hover {
    border-color: var(--text-command);
  }

  .ht-detail-panel {
    flex-shrink: 0;
    width: clamp(20rem, 34vw, 40rem);
    overflow-y: auto;
    z-index: 21;
    background: var(--bg-card);
    box-shadow: 0 0 1.5rem rgba(26, 29, 38, 0.12);
  }

  @media (max-width: 900px) {
    .ht-detail-panel {
      position: fixed;
      inset: 0;
      z-index: 110;
      width: auto;
    }
  }

  .ht-detail-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.75rem 1.5rem;
    border-bottom: 1px solid var(--border);
    background: var(--bg-secondary);
    position: sticky;
    top: 0;
    z-index: 1;
  }

  .ht-detail-title {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
    flex: 1;
    overflow: hidden;
  }

  .ht-detail-symbol {
    font-size: 1.1rem;
  }

  .ht-detail-symbol.event { color: var(--text-event); }
  .ht-detail-symbol.state { color: var(--text-state); }
  .ht-detail-symbol.command { color: var(--text-command); }
  .ht-detail-symbol.actor { color: var(--text-secondary); }

  .ht-detail-name {
    font-weight: 600;
    font-size: 1rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .ht-detail-tick {
    color: var(--text-secondary);
    font-size: 0.85rem;
  }

  .ht-detail-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .ht-esc-hint {
    font-size: 0.65rem;
    color: var(--text-secondary);
    opacity: 0.6;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  @media (max-width: 900px) {
    .ht-esc-hint {
      display: none;
    }
  }

  .ht-detail-close {
    width: 2rem;
    height: 2rem;
    border: none;
    background: transparent;
    color: var(--text-secondary);
    font-size: 1.25rem;
    cursor: pointer;
    border-radius: 0.25rem;
    transition: all 0.15s;
  }

  .ht-detail-close:hover {
    background: var(--bg-primary);
    color: var(--text-primary);
  }

  .ht-detail-content {
    padding: 1rem 1.5rem;
    overflow-x: hidden;
    word-break: break-word;
  }
</style>
