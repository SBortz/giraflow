<script lang="ts">
  import { onMount, type Snippet, untrack } from 'svelte';
  import { buildPath, type Connection, type TimelineItem, type TimelineViewModel } from '../../lib/models';
  import type { TimelineScene } from '../../lib/timeline-scene';
  import ElementPanel from '../shared/ElementPanel.svelte';
  import TimelineHeader from '../shared/TimelineHeader.svelte';

  interface Props {
    /** What is shown */
    viewModel: TimelineViewModel;
    allItems: TimelineItem[];
    connections: Connection[];
    /** Shows an item, also if it is filtered out until then */
    goTo: (item: TimelineItem, show: () => void) => void;
    controls: Snippet;
    activeTick: number | null;
  }

  let { viewModel, allItems, connections, goTo, controls, activeTick = $bindable() }: Props = $props();

  let container: HTMLDivElement;
  let scene = $state.raw<TimelineScene>();
  let failure = $state('');
  let selectedId = $state<string | null>(null);
  let selected = $derived(viewModel.items.find(i => i.id === selectedId) ?? null);
  let path = $derived(buildPath(connections, selected?.id ?? ''));

  onMount(() => {
    let isGone = false;
    void (async () => {
      try {
        const [{ TimelineScene }] = await Promise.all([
          import('../../lib/timeline-scene'),
          // The cards are drawn once, so the font has to be there
          document.fonts.load("600 16px 'JetBrains Mono'"),
          document.fonts.load("400 16px 'JetBrains Mono'"),
        ]);
        if (!isGone) scene = new TimelineScene(container, id => choose(id));
      } catch (error) {
        console.error(error);
        failure = 'This browser cannot show the timeline in space.';
      }
    })();
    return () => {
      isGone = true;
      scene?.dispose();
    };
  });

  let isPlaced = false;
  $effect(() => {
    if (!scene) return;
    scene.show(viewModel, connections);
    untrack(() => {
      scene!.highlight(selected?.id ?? null, path);
      if (isPlaced) return;
      isPlaced = true;
      scene!.start();
      const first = viewModel.items[0]?.element.tick;
      const place = viewModel.items.find(i => i.element.tick === activeTick);
      if (place && place.element.tick !== first) scene!.flyTo(place.id);
    });
  });

  $effect(() => {
    scene?.highlight(selected?.id ?? null, path);
  });

  function choose(id: string | null) {
    selectedId = id;
    const item = allItems.find(i => i.id === id);
    if (!item) return;
    activeTick = item.element.tick;
    history.replaceState({ view: 'timeline', tick: activeTick }, '', `#timeline/tick-${activeTick}`);
    scene?.flyTo(item.id);
  }

  const select = (item: TimelineItem) => goTo(item, () => choose(item.id));

  function handleKeydown(e: KeyboardEvent) {
    if ((e.target as HTMLElement).closest?.('input, textarea, select, .cm-editor')) return;
    if (e.key === 'Escape') choose(null);
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const { items } = viewModel;
    const index = items.findIndex(i => (selected ? i.id === selected.id : i.element.tick === activeTick));
    const next = items[selected ? index + step : Math.max(0, index)];
    if (next) choose(next.id);
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="view">
  <TimelineHeader count={viewModel.count} totalCount={allItems.length} countLabel="elements">
    <div class="toggle-group">
      <button class="ctrl-btn" onclick={() => scene?.zoom(1.25)} title="Smaller">−</button>
      <button class="ctrl-btn" onclick={() => scene?.zoom(0.8)} title="Larger">+</button>
    </div>
    <button class="ctrl-btn fit" onclick={() => scene?.overview()} title="Show everything">Fit</button>
    {@render controls()}
  </TimelineHeader>
  <div class="stage">
    <div
      class="canvas"
      bind:this={container}
      role="img"
      aria-label="The timeline in space. The arrow keys go from one element to the next"
    ></div>
    {#if failure}
      <p class="message">{failure}</p>
    {:else if !scene}
      <p class="message">Loading...</p>
    {:else if !selected}
      <p class="help">
        {matchMedia('(pointer: coarse)').matches
          ? 'Drag to move, two fingers to turn and zoom. Tap a card to follow its path'
          : 'Drag to move, right button to turn, wheel to zoom. Click a card to follow its path'}
      </p>
    {/if}
    {#if selected}
      <ElementPanel element={selected.element} items={allItems} onGo={select} onClose={() => choose(null)} />
    {/if}
  </div>
</div>

<style>
  .view {
    display: flex;
    flex-direction: column;
    height: calc(100dvh - var(--page-header-height));
    font-family: var(--font-mono);
  }

  .stage {
    position: relative;
    display: flex;
    flex: 1;
    min-height: 0;
  }

  .canvas {
    flex: 1;
    min-width: 0;
    overflow: hidden;
  }

  .canvas :global(canvas) {
    display: block;
    touch-action: none;
  }

  .message,
  .help {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    color: var(--text-secondary);
    font-family: var(--font-sans);
    font-size: 0.85rem;
    text-align: center;
    pointer-events: none;
  }

  .message {
    top: 40%;
  }

  .help {
    bottom: 1rem;
    width: max-content;
    max-width: calc(100% - 2rem);
  }
</style>
