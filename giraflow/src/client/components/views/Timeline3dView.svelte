<script lang="ts">
  import { onMount, type Snippet, untrack } from 'svelte';
  import { buildPath, type Connection, type TimelineItem, type TimelineViewModel, type Wanted } from '../../lib/models';
  import { closeWithBack } from '../../lib/back.svelte';
  import { isSteered } from '../../lib/steering';
  import type { StoryStep } from '../../lib/story';
  import { NAME } from '../../lib/card-text';
  import { theme } from '../../lib/theme.svelte';
  import type { Screen, TimelineScene } from '../../lib/timeline-scene';
  import { DEVICES, type Device, deviceOf, isImage, latest, loadWireframe, momentOf, pageAt, SANDBOX } from '../../lib/wireframes';
  import { elementKey, modelStore, wireframeReloadSignal } from '../../stores/model.svelte';
  import ElementPanel from '../shared/ElementPanel.svelte';
  import ChapterStrip from '../shared/ChapterStrip.svelte';
  import StoryStage from '../shared/StoryStage.svelte';
  import TimelineList from '../shared/TimelineList.svelte';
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
    /** Goes on with the story from there */
    onTell: (id: string) => void;
    onStory: () => void;
  }

  let { viewModel, allItems, connections, fresh, wanted, storyStep, isInterrupted = $bindable(), markedId = $bindable(), shownConnections, isFocused, goTo, controls, activeTick = $bindable(), onTell, onStory }: Props = $props();

  let container: HTMLDivElement;
  let width = $state(0);
  let scene = $state.raw<TimelineScene>();
  /** This browser cannot show it, so there is only the list */
  let isFlat = $state(false);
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
        if (!isGone) scene = new TimelineScene(container, id => choose(id), brighten, hover, () => moves++, modelStore.embedded !== null);
      } catch (error) {
        console.error(error);
        isFlat = true;
      }
    })();
    return () => {
      isGone = true;
      scene?.dispose();
    };
  });

  /** What is underlined on the cards. So nobody takes the story for finished that is not */
  let underlined = $derived.by(() => {
    const byKey = new Map<string, Set<string>>();
    for (const { element, fields = [NAME] } of modelStore.findings) {
      if (!element) continue;
      const key = elementKey(element);
      byKey.set(key, new Set([...(byKey.get(key) ?? []), ...fields]));
    }
    return new Map(viewModel.items.flatMap(({ id, element }) => (byKey.has(elementKey(element)) ? [[id, byKey.get(elementKey(element))!] as const] : [])));
  });

  let isPlaced = false;
  let lastFocusId: string | null = null;
  let lastFilter = modelStore.timelineFilter;
  let wasWholeWay = false;
  $effect(() => {
    if (!scene) return;
    void theme.isDark;
    const arriving = untrack(() => viewModel.items.filter(i => fresh.get(i.id) === 'new').map(i => i.id));
    untrack(() => scene!.underline(underlined));
    scene.show(viewModel, shownConnections, arriving);
    const { focusId, isWholeWay, timelineFilter: filter } = modelStore;
    untrack(() => {
      if (storyStep) {
        scene!.makeRoom(storyStep.id, isSteered);
        scene!.tell(storyStep.id, storyStep.sources, null);
      } else scene!.highlight(selected?.id ?? null, path);
      if (isPlaced) {
        // Into the focus, to another place of the same element, or back to where it stands among the others
        if (filter !== lastFilter && !isFocused) {
          // Others are shown now, and the view would be somewhere among them
          scene!.overview();
        } else if ((focusId !== lastFocusId || isWholeWay !== wasWholeWay) && isFocused) {
          selectedId = focusId;
          scene!.overview();
        } else if (focusId !== lastFocusId && lastFocusId) scene!.flyTo(selected?.id ?? lastFocusId);
        lastFocusId = focusId;
        lastFilter = filter;
        wasWholeWay = isWholeWay;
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

  $effect(() => scene?.underline(underlined));

  $effect(() => {
    // Also after the model was shown again, because then the marks are gone
    void viewModel;
    void theme.isDark;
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
    // They go away when the cards are painted again
    void theme.isDark;
    const version = wireframeReloadSignal.value;
    const drafts = modelStore.wireframeDrafts;
    const edited = modelStore.editedWireframes;
    const wanted = viewModel.items.flatMap(({ id, element }) =>
      // The page around it has more room for them
      element.type === 'actor' && !isSteered
        ? (element.wireframes ?? []).map(name => ({ id, src: modelStore.getWireframePath(name) }))
        : []
    );
    let isStale = false;
    void Promise.all(
      wanted.map(async ({ id, src }): Promise<Screen | null> => {
        const address = latest(src, version);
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
      if (storyStep) {
        scene?.makeRoom(storyStep.id, isSteered);
        scene?.tell(storyStep.id, storyStep.sources, null);
      } else if (isFocused) scene?.overview();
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
  let hasMoved = $state(false);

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

  /** Counts how often somebody has turned or moved the timeline */
  let moves = $state(0);
  let spans = $derived.by(() => {
    void moves;
    void viewModel;
    return viewModel.chapters.length > 0 ? (scene?.chapterSpans ?? []) : [];
  });
  /** Where somebody reads or listens */
  let currentChapter = $derived.by(() => {
    const id = storyStep?.id ?? selected?.id;
    return viewModel.chapters.find(part => part.items.some(item => item.id === id))?.id ?? null;
  });

  function chooseChapter(index: number) {
    hasMoved = true;
    following = [];
    if (storyStep) return onTell(viewModel.chapters[index].items[0].id);
    choose(null);
    scene?.flyToChapter(index);
  }
  let hovered = $state<{ id: string; x: number; y: number } | null>(null);
  let hoveredElement = $derived(allItems.find(i => i.id === hovered?.id)?.element);
  const symbols = { event: '●', state: '◆', command: '▶', actor: '○' };

  function hover(id: string | null, x: number, y: number) {
    if (id || hovered) hovered = id ? { id, x, y } : null;
  }

  closeWithBack(
    () => selected !== null,
    () => choose(null)
  );

  function brighten() {
    if (storyStep) scene?.tell(storyStep.id, storyStep.sources, null);
    else scene?.highlight(selected?.id ?? null, path);
  }

  let toldId: string | null = null;
  $effect(() => {
    if (!scene) return;
    if (storyStep) {
      const before = toldId;
      scene.makeRoom(storyStep.id, isSteered);
      toldId = storyStep.id;
      const { id, sources } = storyStep;
      untrack(() => {
        hasMoved = true;
        selectedId = null;
        // Pause or another picture of the same step
        scene!.tell(id, sources, before !== null && sources.includes(before) ? before : null);
      });
    } else {
      if (toldId !== null) scene.flyTo(toldId);
      toldId = null;
      scene.highlight(selected?.id ?? null, path);
    }
  });

  function choose(id: string | null) {
    if (isSteered) return void (id && onTell(id));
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
    const { items } = viewModel;
    const step = { ArrowRight: 1, ArrowLeft: -1, Home: -items.length, End: items.length }[e.key];
    if (!step) return;
    e.preventDefault();
    const index = items.findIndex(i => (selected ? i.id === selected.id : i.element.tick === activeTick));
    const wanted = Math.abs(step) > 1 || selected ? index + step : index;
    const next = items[Math.max(0, Math.min(items.length - 1, wanted))];
    if (next) choose(next.id);
  }
</script>

<svelte:window onkeydown={handleKeydown} onmessage={hear} />

<div class="view">
  {#if !isSteered}
  <TimelineHeader count={viewModel.count} totalCount={allItems.length} countLabel="elements">
    {#if !isFlat}
    <div class="toggle-group">
      <button class="ctrl-btn" onclick={() => scene?.zoom(1.25)} title="Smaller">−</button>
      <button class="ctrl-btn" onclick={() => scene?.zoom(0.8)} title="Larger">+</button>
    </div>
    <button class="ctrl-btn fit" onclick={() => {
      hasMoved = true;
      scene?.overview();
    }} title="Show everything">Fit</button>
    {/if}
    {@render controls()}
  </TimelineHeader>
  {/if}
  <div class="stage">
    <div class="scene" class:told={storyStep !== null} bind:clientWidth={width}>
      <div
        class="canvas"
        class:embedded={modelStore.embedded}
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
      <TimelineList {viewModel} currentId={storyStep?.id ?? selected?.id ?? null} isVisible={isFlat} onChoose={select} />
      {#if viewModel.chapters.length > 0 && scene && !isSteered}
        <ChapterStrip
          chapters={viewModel.chapters}
          {spans}
          {width}
          currentId={currentChapter}
          onChoose={chooseChapter}
        />
      {/if}
      {#if storyStep && scene && !isSteered}
        <StoryStage
          step={storyStep}
          items={viewModel.items}
          connections={connections}
          placeOf={id => scene?.placeOf(id) ?? null}
          version={moves}
          above={viewModel.chapters.length > 0 ? 38 : 0}
        />
      {/if}
      {#if hovered && hoveredElement && !storyStep}
        <p class="hover" style="left: {hovered.x}px; top: {hovered.y}px">
          {symbols[hoveredElement.type]} {hoveredElement.name} @{hoveredElement.tick}
        </p>
      {/if}
      {#if scene && !isSteered}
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
    {#if !scene && !isFlat}
      <p class="message">Loading...</p>
    {:else if viewModel.count === 0}
      <p class="message">Nothing has happened here yet.<br />Tell your AI about your system, or write it as JSON.</p>
    {:else if !hasMoved && !selected && !storyStep}
      <button class="big-story" onclick={onStory}>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5l12 7-12 7z" /></svg>
        Play the story
      </button>
      <p class="help">
        {modelStore.embedded
          ? `Drag to move, ${matchMedia('(pointer: coarse)').matches ? 'tap' : 'click'} a card to follow its path`
          : matchMedia('(pointer: coarse)').matches
            ? 'Time runs to the right. Drag to move, two fingers to zoom, the cube to turn. Tap a card to follow its path'
            : 'Time runs to the right. Drag to move, right button or the cube to turn, wheel to zoom. Click a card to follow its path'}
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

  /* Inside of another page, a finger that moves up or down moves that page */
  .canvas.embedded :global(canvas) {
    touch-action: pan-y !important;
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

  /* There, the player of the story needs its place */
  @media (max-width: 900px) {
    .scene.told > :global(button) {
      display: none;
    }
  }

  /* On a phone, this is the best way to see a model. Elsewhere the button above is large enough */
  .big-story {
    display: none;
  }

  @media (max-width: 600px) {
    .big-story {
      position: absolute;
      bottom: 7.2rem;
      left: 50%;
      display: flex;
      align-items: center;
      gap: 0.6rem;
      padding: 0.9rem 1.6rem 0.9rem 1.2rem;
      transform: translateX(-50%);
      border: none;
      border-radius: 2rem;
      background: var(--fill-command);
      box-shadow: 0 0.4rem 1.4rem rgba(26, 29, 38, 0.3);
      color: white;
      font: 600 1.1rem var(--font-sans);
      white-space: nowrap;
      cursor: pointer;
    }

    .big-story svg {
      width: 1.5rem;
    }
  }

  .hover {
    position: absolute;
    transform: translate(-50%, calc(-100% - 0.75rem));
    padding: 0.25rem 0.6rem;
    border-radius: 0.375rem;
    background: var(--text-primary);
    color: var(--bg-primary);
    font-size: 0.75rem;
    white-space: nowrap;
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
