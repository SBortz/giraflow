<script lang="ts">
  import { onMount, type Snippet, untrack } from 'svelte';
  import { buildPath, type Connection, type TimelineItem, type TimelineViewModel, type Wanted } from '../../lib/models';
  import type { StoryStep } from '../../lib/story';
  import type { Screen, TimelineScene } from '../../lib/timeline-scene';
  import { DEVICES, type Device, deviceOf, isImage, loadWireframe, momentOf, pageAt, SANDBOX } from '../../lib/wireframes';
  import { modelStore, wireframeReloadSignal } from '../../stores/model.svelte';
  import ElementPanel from '../shared/ElementPanel.svelte';
  import TimelineHeader from '../shared/TimelineHeader.svelte';
  import TurnPad from '../shared/TurnPad.svelte';

  interface Props {
    /** What is shown */
    viewModel: TimelineViewModel;
    allItems: TimelineItem[];
    connections: Connection[];
    /** What somebody else has just changed, by item */
    fresh: ReadonlyMap<string, 'new' | 'changed'>;
    wanted: Wanted | null;
    storyStep: StoryStep | null;
    isInterrupted: boolean;
    /** What is selected here */
    markedId: string | null;
    /** Fewer if one item is shown alone */
    shownConnections: Connection[];
    /** Only one item is shown, with what explains it */
    isFocused: boolean;
    /** Shows an item, also if it is filtered out until then */
    goTo: (item: TimelineItem, show: () => void) => void;
    controls: Snippet;
    activeTick: number | null;
  }

  let { viewModel, allItems, connections, fresh, wanted, storyStep, isInterrupted = $bindable(), markedId = $bindable(), shownConnections, isFocused, goTo, controls, activeTick = $bindable() }: Props = $props();

  let container: HTMLDivElement;
  let scene = $state.raw<TimelineScene>();
  let failure = $state('');
  let selectedId = $state<string | null>(null);
  let selected = $derived(viewModel.items.find(i => i.id === selectedId) ?? null);
  let path = $derived(buildPath(shownConnections, selected?.id ?? ''));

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
        if (!isGone) scene = new TimelineScene(container, id => choose(id), brighten);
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
  let lastFocusId: string | null = null;
  $effect(() => {
    if (!scene) return;
    const arriving = untrack(() => viewModel.items.filter(i => fresh.get(i.id) === 'new').map(i => i.id));
    scene.show(viewModel, shownConnections, isFocused, arriving);
    const focusId = modelStore.focusId;
    untrack(() => {
      if (storyStep) scene!.tell(storyStep.id, storyStep.sources, null);
      else scene!.highlight(selected?.id ?? null, path);
      if (isPlaced) {
        // Into the focus, to another place of the same element, or back to where it stands among the others
        if (focusId !== lastFocusId && isFocused) {
          selectedId = focusId;
          scene!.overview();
        } else if (focusId !== lastFocusId && lastFocusId) scene!.flyTo(selected?.id ?? lastFocusId);
        lastFocusId = focusId;
        return;
      }
      lastFocusId = focusId;
      isPlaced = true;
      scene!.start();
      const first = viewModel.items[0]?.element.tick;
      const place = viewModel.items.find(i => i.element.tick === activeTick);
      if (place && place.element.tick !== first) {
        hasMoved = true;
        scene!.flyTo(place.id);
      }
    });
  });

  $effect(() => {
    // Also after the model was shown again, because then the marks are gone
    void viewModel;
    scene?.mark(fresh);
  });

  let handledRequest: unknown = null;
  /** Where the view went by itself. When the devices are there, it goes again, to have them in sight */
  let following: string[] = [];
  $effect(() => {
    if (!scene || !wanted || storyStep || wanted.request === handledRequest) return;
    handledRequest = wanted.request;
    const { items, isChosen } = wanted;
    untrack(() => {
      hasMoved = true;
      if (isChosen) select(items[0]);
      // Whoever reads something is not taken away from it
      else if (!selected) {
        following = items.map(i => i.id);
        scene!.flyToAll(following);
      }
    });
  });

  // What the actors see, also if it is not saved yet
  $effect(() => {
    if (!scene) return;
    const version = wireframeReloadSignal.value;
    const drafts = modelStore.wireframeDrafts;
    const edited = modelStore.editedWireframes;
    const wanted = viewModel.items.flatMap(({ id, element }) =>
      element.type === 'actor'
        ? (element.wireframes ?? []).map(name => ({ id, src: modelStore.getWireframePath(name) }))
        : []
    );
    let isStale = false;
    void Promise.all(
      wanted.map(async ({ id, src }): Promise<Screen | null> => {
        const address = version > 0 ? `${src}?_t=${version}` : src;
        if (isImage(src)) return showImage(id, address);
        const own = drafts.get(src)?.text ?? edited[src];
        const text = own ?? (await loadWireframe(address).then(r => (r.status === 'there' ? r.text : undefined)));
        if (text === undefined) return null;
        const page = document.createElement('iframe');
        page.setAttribute('sandbox', SANDBOX);
        page.srcdoc = pageAt(text, src, momentOf(id, allItems, connections));
        return { id, device: deviceOf(text) ?? 'desktop', element: framed(page) };
      })
    ).then(screens => {
      if (isStale) return;
      scene?.showScreens(screens.filter(s => s !== null));
      if (storyStep) scene?.tell(storyStep.id, storyStep.sources, null);
      else if (isFocused) scene?.overview();
      else if (following.length > 0) scene?.flyToAll(following);
      else if (selected) scene?.flyTo(selected.id);
      else if (!hasMoved) scene?.start();
    });
    return () => (isStale = true);
  });

  /** The pages tell where the button is that sends the command. They are strangers, so only numbers are taken */
  function hear({ data, source }: MessageEvent) {
    if (data?.giraflow !== 'button' || typeof data.x !== 'number' || typeof data.y !== 'number') return;
    const pages = container.querySelectorAll('iframe');
    const page = [...pages].find(p => p.contentWindow === source);
    if (page) scene?.placeButton(page.parentElement!, { x: data.x, y: data.y });
  }

  /** Nobody has moved anything, so the beginning can be shown again once the devices are there */
  let hasMoved = false;

  function framed(content: HTMLElement): HTMLElement {
    Object.assign(content.style, { width: '100%', height: '100%', border: 'none', background: 'white', display: 'block' });
    const element = document.createElement('div');
    element.append(content);
    return element;
  }

  async function showImage(id: string, address: string): Promise<Screen | null> {
    const image = new Image();
    image.src = address;
    image.style.objectFit = 'contain';
    try {
      await image.decode();
    } catch {
      return null;
    }
    const shape = image.naturalWidth / image.naturalHeight;
    const distance = (d: Device) => Math.abs(Math.log((DEVICES[d].width / DEVICES[d].height) / shape));
    const devices = Object.keys(DEVICES) as Device[];
    const device = devices.sort((a, b) => distance(a) - distance(b))[0];
    return { id, device, element: framed(image) };
  }

  $effect(() => {
    markedId = selected?.id ?? null;
  });

  function brighten() {
    if (storyStep) scene?.tell(storyStep.id, storyStep.sources, null);
    else scene?.highlight(selected?.id ?? null, path);
  }

  let toldId: string | null = null;
  $effect(() => {
    if (!scene) return;
    if (storyStep) {
      const before = toldId;
      toldId = storyStep.id;
      const { id, sources } = storyStep;
      untrack(() => {
        hasMoved = true;
        selectedId = null;
        // Pause or another picture of the same step
        scene!.tell(id, sources, before !== null && sources.includes(before) ? before : null);
      });
    } else {
      toldId = null;
      scene.highlight(selected?.id ?? null, path);
    }
  });

  function choose(id: string | null) {
    selectedId = id;
    const item = allItems.find(i => i.id === id);
    if (!item) return;
    activeTick = item.element.tick;
    history.replaceState({ view: 'timeline', tick: activeTick }, '', `#timeline/tick-${activeTick}`);
    // In the focus, everything is in sight already
    if (!isFocused) scene?.flyTo(item.id);
  }

  const select = (item: TimelineItem) => goTo(item, () => choose(item.id));

  function handleKeydown(e: KeyboardEvent) {
    if ((e.target as HTMLElement).closest?.('input, textarea, select, .cm-editor')) return;
    if (e.key === 'Escape') {
      if (selected) choose(null);
      else modelStore.focusId = null;
    }
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const { items } = viewModel;
    const index = items.findIndex(i => (selected ? i.id === selected.id : i.element.tick === activeTick));
    const next = items[selected ? index + step : Math.max(0, index)];
    if (next) choose(next.id);
  }
</script>

<svelte:window onkeydown={handleKeydown} onmessage={hear} />

<div class="view">
  <TimelineHeader count={viewModel.count} totalCount={allItems.length} countLabel="elements">
    <div class="toggle-group">
      <button class="ctrl-btn" onclick={() => scene?.zoom(1.25)} title="Smaller">−</button>
      <button class="ctrl-btn" onclick={() => scene?.zoom(0.8)} title="Larger">+</button>
    </div>
    <button class="ctrl-btn fit" onclick={() => {
      hasMoved = true;
      scene?.overview();
    }} title="Show everything">Fit</button>
    {@render controls()}
  </TimelineHeader>
  <div class="stage">
    <div class="scene">
      <div
        class="canvas"
        onpointerdown={() => {
          hasMoved = true;
          following = [];
          isInterrupted = true;
        }}
        onwheel={() => {
          hasMoved = true;
          isInterrupted = true;
        }}
        bind:this={container}
        role="img"
        aria-label="The timeline in space. The arrow keys go from one element to the next"
      ></div>
      {#if scene}
        <TurnPad
          onTurn={(x, y) => {
            hasMoved = true;
            scene?.turn(x, y);
          }}
          onNext={() => {
            hasMoved = true;
            scene?.nextAngle();
          }}
        />
      {/if}
    </div>
    {#if failure}
      <p class="message">{failure}</p>
    {:else if !scene}
      <p class="message">Loading...</p>
    {:else if !selected && !storyStep}
      <p class="help">
        {matchMedia('(pointer: coarse)').matches
          ? 'Drag to move, two fingers to zoom, the cube to turn. Tap a card to follow its path'
          : 'Drag to move, right button or the cube to turn, wheel to zoom. Click a card to follow its path'}
      </p>
    {/if}
    {#if selected}
      <ElementPanel element={selected.element} items={allItems} {connections} onGo={select} onClose={() => choose(null)} />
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

  .scene {
    position: relative;
    flex: 1;
    min-width: 0;
    min-height: 0;
  }

  .canvas {
    position: absolute;
    inset: 0;
    background: var(--bg-primary);
    min-width: 0;
    overflow: hidden;
  }

  .canvas :global(canvas) {
    display: block;
    touch-action: none;
  }

  /* Below the canvas, so that the path can still be seen */
  @media (max-width: 900px) {
    .stage {
      flex-direction: column;
    }

    .stage :global(.ht-detail-panel) {
      position: static;
      width: auto;
      height: 45%;
    }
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
    max-width: calc(100% - 11rem);
  }
</style>
