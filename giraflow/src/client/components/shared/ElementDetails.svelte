<!-- What an element has besides its name. Used by both timelines -->
<script lang="ts">
  import { elementKey, modelStore } from '../../stores/model.svelte';
  import { isActor, isCommand, isEvent, isState } from '../../lib/types';
  import type { TimelineElement } from '../../lib/types';
  import type { Connection, TimelineItem } from '../../lib/models';
  import { TITLES } from '../../lib/validation';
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

  let id = $derived(items.find(i => i.element === element)?.id ?? '');

  /** What an arrow leads to from here ('from') or comes from ('to') */
  function neighbours(side: 'from' | 'to') {
    const other = side === 'from' ? 'to' : 'from';
    const ids = new Set(connections.filter(c => c[side] === id).map(c => c[other]));
    return items.filter(i => ids.has(i.id)).map(item => ({ item, when: '' }));
  }

  /** The next place of each view that shows this event. If there is none after it, the last one before */
  let shownIn = $derived.by(() => {
    const next = neighbours('from');
    const names = new Set(next.map(({ item }) => item.element.name));
    const earlier = items.filter(
      ({ element: e }) => e.type === 'state' && e.sourcedFrom.includes(element.name) && !names.has(e.name)
    );
    const last = new Map(earlier.map(item => [item.element.name, item]));
    return [...next, ...[...last.values()].map(item => ({ item, when: '(only earlier)' }))];
  });

  let findings = $derived(modelStore.findings.filter(f => f.element && elementKey(f.element) === elementKey(element)));

  let moment = $derived(momentOf(id, items, connections));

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

{#snippet reference(type: string, name: string, target: TimelineItem | undefined, when = '')}
  {#if target}
    <button class="reference {type}" onclick={() => onGo(target)} title="Go to {target.element.name} @{target.element.tick}">
      {name}{#if when}<small>{` ${when}`}</small>{/if}
    </button>
  {:else}
    <span class="{type} missing" title="Not in the timeline">{name}</span>
  {/if}
{/snippet}

{#snippet places(label: string, list: { item: TimelineItem; when: string }[])}
  {#if list.length > 0}
    <p>
      {label}
      {#each list as { item, when }}{@render reference(item.element.type, item.element.name, item, when)}{/each}
    </p>
  {/if}
{/snippet}

{#each findings as { message, severity }}
  <div class="finding">
    <b>{TITLES[severity]}</b>
    {message}
  </div>
{/each}
{#if isEvent(element)}
  {#if element.producedBy}
    <p>produced by {@render reference('command', element.producedBy, findProducer(element.producedBy))}</p>
  {/if}
  {@render places('shown in', shownIn)}
{:else if isState(element)}
  {#if element.sourcedFrom.length > 0}
    <p>
      sourced from
      {#each element.sourcedFrom as name}
        {@const target = find('event', name)}
        {@render reference('event', name, target, target && target.element.tick >= element.tick ? '(later)' : '')}
      {/each}
    </p>
  {/if}
  {@render places('read by', neighbours('from'))}
{:else if isCommand(element)}
  {@render places('sent by', neighbours('to'))}
  {@render places('leads to', neighbours('from'))}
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

  .finding {
    margin-bottom: 0.75rem;
    padding: 0.6rem 0.75rem;
    border-radius: 0.5rem;
    background: color-mix(in srgb, var(--color-look-again) 9%, var(--bg-card));
    color: var(--text-primary);
    font-family: var(--font-sans);
    font-size: 0.85rem;
    line-height: 1.45;
  }

  .finding b {
    display: block;
    font-weight: 600;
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

  small {
    color: var(--text-secondary);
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
  .actor { color: var(--text-secondary); }

  .wireframe {
    margin-top: 0.75rem;
  }

  :global(.json-display.example) {
    font-size: 0.75rem;
  }
</style>
