<!-- What an element has besides its name. Used by both timelines -->
<script lang="ts">
  import { modelStore } from '../../stores/model.svelte';
  import { isActor, isEvent, isState } from '../../lib/types';
  import type { TimelineElement } from '../../lib/types';
  import type { Connection, TimelineItem } from '../../lib/models';
  import { momentOf } from '../../lib/wireframes';
  import JsonDisplay from './JsonDisplay.svelte';
  import WireframeViewer from './WireframeViewer.svelte';

  interface Props {
    element: TimelineElement;
    /** Where the references lead to */
    items: TimelineItem[];
    connections: Connection[];
    onGo: (item: TimelineItem) => void;
  }

  let { element, items, connections, onGo }: Props = $props();

  let moment = $derived(momentOf(items.find(i => i.element === element)?.id ?? '', items, connections));

  /** The place that is meant: the last one before this element, or the next one for a command that is sent */
  function find(type: string, name: string): TimelineItem | undefined {
    const all = items.filter(i => i.element.type === type && i.element.name === name);
    const isBefore = (i: TimelineItem) => i.element.tick <= element.tick;
    return type === 'command'
      ? (all.find(i => !isBefore(i)) ?? all.at(-1))
      : (all.findLast(isBefore) ?? all[0]);
  }

  const findProducer = (producedBy: string) =>
    items.find(i => i.element.type === 'command' && `${i.element.name}-${i.element.tick}` === producedBy);
</script>

{#snippet reference(type: string, name: string, target: TimelineItem | undefined)}
  {#if target}
    <button class="reference {type}" onclick={() => onGo(target)} title="Go to {target.element.name} @{target.element.tick}">
      {name}
    </button>
  {:else}
    <span class="{type} missing" title="Not in the timeline">{name}</span>
  {/if}
{/snippet}

{#if isEvent(element) && element.producedBy}
  <p>produced by {@render reference('command', element.producedBy, findProducer(element.producedBy))}</p>
{:else if isState(element) && element.sourcedFrom.length > 0}
  <p>
    sourced from
    {#each element.sourcedFrom as name}{@render reference('event', name, find('event', name))}{/each}
  </p>
{:else if isActor(element)}
  <p>
    {#if element.readsView.length > 0}
      reads
      {#each element.readsView as name}{@render reference('state', name, find('state', name))}{/each}
    {/if}
    {#if element.sendsCommand}
      → sends {@render reference('command', element.sendsCommand, find('command', element.sendsCommand))}
    {/if}
  </p>
  {#each element.wireframes ?? [] as wireframe}
    <div class="wireframe">
      <WireframeViewer {moment} src={modelStore.getWireframePath(wireframe)} title="{element.name} - {wireframe}" />
    </div>
  {/each}
{/if}
{#if 'example' in element && element.example !== undefined}
  <JsonDisplay data={element.example} class="example" />
{/if}

<style>
  p {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.15rem 0.5rem;
    margin-bottom: 0.5rem;
    font-size: 0.85rem;
    color: var(--text-secondary);
  }

  .reference {
    padding: 0;
    border: none;
    background: none;
    font-size: inherit;
    cursor: pointer;
    overflow-wrap: anywhere;
    text-align: left;
  }

  .reference:hover {
    text-decoration: underline;
  }

  .missing {
    text-decoration: underline wavy var(--color-warning);
    text-underline-offset: 0.2em;
  }

  .event { color: var(--text-event); }
  .state { color: var(--text-state); }
  .command { color: var(--text-command); }

  .wireframe {
    margin-top: 0.75rem;
  }

  :global(.json-display.example) {
    font-size: 0.75rem;
  }
</style>
