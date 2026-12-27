<!-- The details of the selected element, next to the timeline. On a phone in front of it -->
<script lang="ts">
  import type { Connection, TimelineItem } from '../../lib/models';
  import type { TimelineElement } from '../../lib/types';
  import ElementDetails from './ElementDetails.svelte';

  interface Props {
    element: TimelineElement;
    items: TimelineItem[];
    connections: Connection[];
    onGo: (item: TimelineItem) => void;
    onClose: () => void;
  }

  let { element, items, connections, onGo, onClose }: Props = $props();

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
    <ElementDetails element={element} {items} {connections} {onGo} />
  </div>
</aside>

<style>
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
