<script lang="ts">
  import { onMount, type Snippet, tick, untrack } from 'svelte';
  import { isActor } from "../../lib/types";
  import type { TimelineElement } from "../../lib/types";
  import { buildColumns, laneRow, type Connection, type TimelineItem, type TimelineViewModel, type Wanted } from "../../lib/models";
  import { closeWithBack } from "../../lib/back.svelte";
  import { getExampleFields } from "../../lib/card-text";
  import { findRoutes, toSvgPath, type Way } from "../../lib/routes";
  import type { StoryStep } from "../../lib/story";
  import ElementPanel from "../shared/ElementPanel.svelte";
  import ChapterStrip from "../shared/ChapterStrip.svelte";
  import StoryStage from "../shared/StoryStage.svelte";
  import TimelineHeader from "../shared/TimelineHeader.svelte";

  // Props
  interface Props {
    /** What is shown */
    viewModel: TimelineViewModel;
    allItems: TimelineItem[];
    connections: Connection[];
    /** What somebody else has just changed, by item */
    fresh: ReadonlyMap<string, 'new' | 'changed'>;
    wanted: Wanted | null;
    storyStep: StoryStep | null;
    /** What is selected here */
    markedId: string | null;
    /** Fewer if one item is shown alone */
    shownConnections: Connection[];
    /** Shows an item, also if it is filtered out until then */
    goTo: (item: TimelineItem, show: () => void) => void;
    controls: Snippet;
    /** Goes on with the story from there */
    onTell: (id: string) => void;
    activeTick: number | null;
    zoomLevel: number;
    wheelMode: 'zoom' | 'scroll';
  }

  let {
    viewModel,
    allItems,
    connections,
    fresh,
    wanted,
    storyStep,
    markedId = $bindable(),
    shownConnections,
    goTo,
    controls,
    onTell,
    activeTick = $bindable(),
    zoomLevel = $bindable(),
    wheelMode = $bindable(),
  }: Props = $props();

  const symbols: Record<string, string> = {
    event: "●",
    state: "◆",
    command: "▶",
    actor: "○",
  };

  // Zoom constants
  const ZOOM_MIN = 0.3;
  const ZOOM_MAX = 2.0;
  const ZOOM_STEP = 0.1;

  let timelineItems = $derived(viewModel.items);
  let laneConfig = $derived(viewModel.laneConfig);

  // Selected element for detail panel (separate from scroll sync). Only what identifies it, because the element itself
  // is another one after every change of the model
  let selected = $state<{ id: string; type: string } | null>(null);
  let selectedElement = $derived(
    timelineItems.find(i => i.id === selected?.id && i.element.type === selected.type)?.element ?? null
  );
  let scrollAreaEl: HTMLDivElement | undefined = $state();

  // Register wheel handler with { passive: false } so preventDefault works in Chrome
  onMount(() => {
    if (scrollAreaEl) {
      scrollAreaEl.addEventListener('wheel', handleWheel, { passive: false });
      return () => scrollAreaEl?.removeEventListener('wheel', handleWheel);
    }
  });

  // One-time scroll when data is ready
  let hasScrolledOnce = false;
  $effect(() => {
    // Wait for data to be ready
    if (hasScrolledOnce) return;
    if (activeTick === null || timelineItems.length === 0) return;
    
    // Mark as done and scroll
    hasScrolledOnce = true;
    const tick = activeTick; // Capture value
    requestAnimationFrame(() => {
      scrollToTick(tick);
    });
  });

  // When user selects element, update activeTick and URL
  function selectElement(id: string, el: TimelineElement) {
    selected = { id, type: el.type };
    activeTick = el.tick;
    // Update URL hash
    history.replaceState(
      { view: "timeline", tick: el.tick },
      "",
      `#timeline/tick-${el.tick}`
    );
  }

  function updateActiveTickFromScroll() {
    if (!scrollAreaEl || tickColumns.length === 0) return;
    const centerX = scrollAreaEl.scrollLeft + scrollAreaEl.clientWidth / 2 - LABEL_WIDTH;
    const { tick } = tickColumns.findLast(col => col.start * TICK_WIDTH <= centerX) ?? tickColumns[0];
    if (tick !== activeTick) {
      activeTick = tick;
      history.replaceState({ view: "timeline", tick }, "", `#timeline/tick-${tick}`);
    }
  }

  function scrollToTick(tick: number, smooth = false) {
    const column = tickColumns.find(col => col.tick === tick);
    if (column && scrollAreaEl) {
      const middle = LABEL_WIDTH + (column.start + column.width / 2) * TICK_WIDTH;
      const targetX = middle - scrollAreaEl.clientWidth / 2;
      scrollAreaEl.scrollTo({ left: Math.max(0, targetX), behavior: smooth ? 'smooth' : 'instant' });
    }
  }

  let tickColumns = $derived(buildColumns(timelineItems));
  let placeCount = $derived(tickColumns.reduce((sum, column) => sum + column.width, 0));

  // Layout — scaled by zoom
  const LABEL_WIDTH = 28;
  /** The names of the chapters, which stay at the top */
  const STRIP = 40;
  let above = $derived(viewModel.chapters.length > 0 ? STRIP : 0);
  const LANES_TOP = 24; // Space above lanes for tick labels
  const BASE_TICK_WIDTH = 224; // With room for lines between the cards
  const BASE_LANE_HEIGHT = 104;
  const BASE_BOX_WIDTH = 180;
  const BASE_BOX_HEIGHT = 84;

  let TICK_WIDTH = $derived(Math.round(BASE_TICK_WIDTH * zoomLevel));
  let LANE_HEIGHT = $derived(Math.round(BASE_LANE_HEIGHT * zoomLevel));
  let BOX_WIDTH = $derived(Math.round(BASE_BOX_WIDTH * zoomLevel));
  let BOX_HEIGHT = $derived(Math.round(BASE_BOX_HEIGHT * zoomLevel));
  const MAX_FIELDS = 3;

  const getLaneY = (item: TimelineItem) => LANES_TOP + (laneRow(item, laneConfig) + 0.5) * LANE_HEIGHT;

  /** Lines between the cards of what is selected and what it is connected with */
  let lines = $derived.by(() => {
    const id = storyStep?.id ?? (selectedElement && selected?.id);
    if (!id) return [];
    const places = new Map(
      tickColumns.flatMap(({ start, items }) =>
        items.map(item => [
          item.id,
          { x: (start + item.place + 0.5) * TICK_WIDTH, y: getLaneY(item), z: 0 },
        ])
      )
    );
    const known = shownConnections.filter(
      // The story only looks back, to not tell too much
      ({ from, to }) => ((!storyStep && from === id) || to === id) && places.has(from) && places.has(to)
    );
    const ways = known.map(({ from, to }) => ({ from: places.get(from)!, to: places.get(to)! }));
    // Along the border of the lane that a line leads to, on the side where it comes from
    const border = ({ from, to }: Way) => to.y + (Math.sign(from.y - to.y) * LANE_HEIGHT) / 2;
    const room = {
      width: BOX_WIDTH,
      height: BOX_HEIGHT,
      gap: TICK_WIDTH - BOX_WIDTH,
      spacing: 4 * zoomLevel,
      free: (LANE_HEIGHT - BOX_HEIGHT) / 2 - 2,
    };
    const routes = findRoutes(ways, border, room, 9);
    return known.map(({ from, to, type }, i) => ({ key: `${from} ${to}`, type, path: toSvgPath(routes[i]) }));
  });

  // Total height
  let totalHeight = $derived(
    LANES_TOP + (laneConfig.actorRoles.length + 1 + laneConfig.eventSystems.length) * LANE_HEIGHT
  );

  // Drag-to-pan state
  let isDragging = $state(false);
  let dragStart = { x: 0, y: 0, scrollLeft: 0, scrollTop: 0 };
  
  function handleMouseDown(e: MouseEvent) {
    if (e.button !== 2 || !scrollAreaEl) return;
    e.preventDefault();

    isDragging = true;
    dragStart = {
      x: e.clientX,
      y: e.clientY,
      scrollLeft: scrollAreaEl.scrollLeft,
      scrollTop: scrollAreaEl.scrollTop
    };
    scrollAreaEl.style.cursor = 'grabbing';
  }

  function handleMouseMove(e: MouseEvent) {
    if (!isDragging || !scrollAreaEl) return;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    scrollAreaEl.scrollLeft = dragStart.scrollLeft - dx;
    scrollAreaEl.scrollTop = dragStart.scrollTop - dy;
  }

  function handleMouseUp() {
    if (!isDragging || !scrollAreaEl) return;
    isDragging = false;
    scrollAreaEl.style.cursor = '';
  }

  function handleMouseLeave() {
    if (isDragging && scrollAreaEl) {
      isDragging = false;
      scrollAreaEl.style.cursor = '';
    }
  }

  function handleWheel(e: WheelEvent) {
    if (!scrollAreaEl) return;

    if (wheelMode === 'scroll') {
      // Scroll mode: wheel → horizontal, shift+wheel → vertical
      e.preventDefault();
      if (e.shiftKey) {
        scrollAreaEl.scrollTop += e.deltaY;
      } else {
        scrollAreaEl.scrollLeft += e.deltaY;
      }
      return;
    }

    // Zoom mode: shift+wheel → horizontal scroll
    if (e.shiftKey) {
      e.preventDefault();
      scrollAreaEl.scrollLeft += e.deltaY;
      return;
    }

    // Zoom mode: wheel → zoom towards cursor
    e.preventDefault();
    const rect = scrollAreaEl.getBoundingClientRect();
    const cursorX = e.clientX - rect.left + scrollAreaEl.scrollLeft;
    const cursorY = e.clientY - rect.top + scrollAreaEl.scrollTop;
    const fractionX = cursorX / scrollAreaEl.scrollWidth;
    const fractionY = cursorY / scrollAreaEl.scrollHeight;

    const oldZoom = zoomLevel;
    const delta = e.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP;
    zoomLevel = Math.round(Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, zoomLevel + delta)) * 100) / 100;

    if (zoomLevel !== oldZoom) {
      requestAnimationFrame(() => {
        if (!scrollAreaEl) return;
        const newX = fractionX * scrollAreaEl.scrollWidth - (e.clientX - rect.left);
        const newY = fractionY * scrollAreaEl.scrollHeight - (e.clientY - rect.top);
        scrollAreaEl.scrollLeft = newX;
        scrollAreaEl.scrollTop = newY;
      });
    }
  }

  /** Keeps the middle where it is */
  function zoomTo(level: number) {
    const tick = activeTick;
    zoomLevel = Math.round(Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, level)) * 100) / 100;
    if (tick !== null) requestAnimationFrame(() => scrollToTick(tick));
  }

  /** Everything if it can still be read, otherwise all lanes, as large as possible */
  function fit() {
    if (!scrollAreaEl) return;
    const SCROLLBAR = 14;
    const lanes = laneConfig.actorRoles.length + 1 + laneConfig.eventSystems.length;
    const height = (scrollAreaEl.clientHeight - above - LANES_TOP - SCROLLBAR) / (lanes * BASE_LANE_HEIGHT);
    const width = (scrollAreaEl.clientWidth - LABEL_WIDTH - 50) / (placeCount * BASE_TICK_WIDTH);
    zoomTo(Math.floor(Math.min(1, height, width >= 0.6 ? width : 1) * 100) / 100);
  }

  function select(item: TimelineItem) {
    goTo(item, () => {
      selectElement(item.id, item.element);
      scrollToTick(item.element.tick, true);
    });
  }

  $effect(() => {
    markedId = selected?.id ?? null;
  });

  // The story shows its step large above the timeline, which gets smaller for it
  let zoomBefore: number | null = null;
  $effect(() => {
    const isTold = storyStep !== null;
    untrack(() => {
      if (isTold && zoomBefore === null) {
        selected = null;
        zoomBefore = zoomLevel;
        requestAnimationFrame(fit);
      } else if (!isTold && zoomBefore !== null) {
        zoomLevel = zoomBefore;
        zoomBefore = null;
      }
    });
    if (storyStep) requestAnimationFrame(() => storyStep && scrollToTick(storyStep.element.tick, true));
  });

  let container = $state<HTMLElement>();
  let scrolls = $state(0);
  let visibleWidth = $state(0);

  /** Where each chapter begins and ends, in places */
  let chapterPlaces = $derived(
    viewModel.chapters.map(({ items }) => {
      const first = tickColumns.find(col => col.tick === items[0].element.tick)!;
      const last = tickColumns.find(col => col.tick === items.at(-1)!.element.tick)!;
      return { from: first.start, to: last.start + last.width };
    })
  );
  let spans = $derived.by(() => {
    void scrolls;
    const left = LABEL_WIDTH - (scrollAreaEl?.scrollLeft ?? 0);
    return chapterPlaces.map(({ from, to }) => ({ from: left + from * TICK_WIDTH, to: left + to * TICK_WIDTH }));
  });
  let currentChapter = $derived.by(() => {
    const id = storyStep?.id ?? (selectedElement ? selected?.id : null);
    return viewModel.chapters.find(part => part.items.some(item => item.id === id))?.id ?? null;
  });

  function chooseChapter(index: number) {
    const [first] = viewModel.chapters[index].items;
    if (storyStep) return onTell(first.id);
    closeDetails();
    scrollAreaEl?.scrollTo({ left: chapterPlaces[index].from * TICK_WIDTH, behavior: 'smooth' });
  }

  function placeOf(id: string) {
    const card = container?.querySelector(`[data-id="${id}"]`)?.getBoundingClientRect();
    const box = container?.getBoundingClientRect();
    return card && box ? { x: card.x - box.x, y: card.y - box.y, width: card.width, height: card.height } : null;
  }

  /** The details open next to the timeline and make it narrower: a card at the right edge would be gone */
  async function keepInSight(id: string, elementTick: number) {
    await tick();
    const card = placeOf(id);
    if (!card || !scrollAreaEl) return;
    if (card.x < LABEL_WIDTH || card.x + card.width > scrollAreaEl.clientWidth) scrollToTick(elementTick, true);
  }

  let handledRequest: unknown = null;
  $effect(() => {
    if (!wanted || storyStep || !scrollAreaEl || wanted.request === handledRequest) return;
    handledRequest = wanted.request;
    const { items: [first], isChosen } = wanted;
    // Whoever reads something is not taken away from it
    if (isChosen) select(first);
    else if (!selected) requestAnimationFrame(() => scrollToTick(first.element.tick, true));
  });

  closeWithBack(() => selected !== null, () => closeDetails());

  function closeDetails() {
    selected = null;
  }
  
  function handleKeydown(e: KeyboardEvent) {
    if (selectedElement === null || (e.target as HTMLElement).closest?.('input, textarea, select, .cm-editor')) return;
    if (e.key === 'Escape') closeDetails();
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = timelineItems[timelineItems.findIndex(i => i.element === selectedElement) + step];
    if (next) select(next);
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="horizontal-timeline">
  <TimelineHeader count={timelineItems.length} totalCount={allItems.length} countLabel="elements">
    <div class="toggle-group">
      <button class="ctrl-btn" onclick={() => zoomTo(zoomLevel - ZOOM_STEP)} title="Smaller" disabled={zoomLevel <= ZOOM_MIN}>−</button>
      <button class="ctrl-btn zoom-level" onclick={() => zoomTo(1)} title="Back to 100%">{Math.round(zoomLevel * 100)}%</button>
      <button class="ctrl-btn" onclick={() => zoomTo(zoomLevel + ZOOM_STEP)} title="Larger" disabled={zoomLevel >= ZOOM_MAX}>+</button>
    </div>
    <button class="ctrl-btn fit" onclick={fit} title="Show as much as can still be read">Fit</button>
    <button
      class="ctrl-btn mobile-hide"
      class:active={wheelMode === 'scroll'}
      onclick={() => { wheelMode = wheelMode === 'zoom' ? 'scroll' : 'zoom'; }}
      title={wheelMode === 'zoom' ? 'The mouse wheel zooms. Click to scroll with it' : 'The mouse wheel scrolls. Click to zoom with it'}
    >
      {#if wheelMode === 'zoom'}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35M8 11h6M11 8v6" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      {:else}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      {/if}
    </button>
    {@render controls()}
  </TimelineHeader>

  <div class="ht-container" class:told={storyStep !== null} bind:this={container}>
    {#if storyStep}
      <StoryStage step={storyStep} items={timelineItems} {connections} {placeOf} version={[scrolls, zoomLevel]} {above} />
    {/if}
    {#if above > 0}
      <div class="ht-chapters" style="width: {visibleWidth}px">
        <ChapterStrip chapters={viewModel.chapters} {spans} width={visibleWidth} currentId={currentChapter} onChoose={chooseChapter} />
      </div>
    {/if}
    <!-- Scrollable timeline area -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class="ht-scroll-area"
      bind:clientWidth={visibleWidth}
      bind:this={scrollAreaEl}
      onmousedown={handleMouseDown}
      onmousemove={handleMouseMove}
      onmouseup={handleMouseUp}
      onmouseleave={handleMouseLeave}
      oncontextmenu={(e) => e.preventDefault()}
      onscroll={() => {
        scrolls++;
        updateActiveTickFromScroll();
      }}
    >
      <div class="ht-content" style="padding-top: {storyStep ? 0 : above}px">
        <!-- They stay at the left, but scroll up and down with the lanes -->
        <div class="ht-lane-labels" style="height: {totalHeight}px; font-size: {zoomLevel}em;">
          {#each laneConfig.actorRoles as role, i}
            <div class="ht-lane-label actor" style="top: {LANES_TOP + i * LANE_HEIGHT}px; height: {LANE_HEIGHT}px;">
              <span title={role}>{role || 'Actors'}</span>
            </div>
          {/each}
          <div class="ht-lane-label center" style="top: {LANES_TOP + laneConfig.actorRoles.length * LANE_HEIGHT}px; height: {LANE_HEIGHT}px;">
            <span>Commands, views</span>
          </div>
          {#each laneConfig.eventSystems as system, i}
            <div class="ht-lane-label event" style="top: {LANES_TOP + (laneConfig.actorRoles.length + 1 + i) * LANE_HEIGHT}px; height: {LANE_HEIGHT}px;">
              <span title={system}>{system || 'Events'}</span>
            </div>
          {/each}
        </div>
        <div class="ht-canvas" style="width: {placeCount * TICK_WIDTH + 50}px; height: {totalHeight}px; font-size: {zoomLevel}em;">
          <!-- Lane backgrounds -->
          {#each laneConfig.actorRoles as _, i}
            <div class="ht-lane-bg actor" style="top: {LANES_TOP + i * LANE_HEIGHT}px; height: {LANE_HEIGHT}px;"></div>
          {/each}
          <div class="ht-lane-bg center" style="top: {LANES_TOP + laneConfig.actorRoles.length * LANE_HEIGHT}px; height: {LANE_HEIGHT}px;"></div>
          {#each laneConfig.eventSystems as _, i}
            <div class="ht-lane-bg event" style="top: {LANES_TOP + (laneConfig.actorRoles.length + 1 + i) * LANE_HEIGHT}px; height: {LANE_HEIGHT}px;"></div>
          {/each}

          {#each chapterPlaces.slice(1) as { from } (from)}
            <div class="ht-chapter-start" style="left: {from * TICK_WIDTH}px; height: {totalHeight}px"></div>
          {/each}

          <svg class="ht-lines" width={placeCount * TICK_WIDTH + 50} height={totalHeight} aria-hidden="true">
          <defs>
            {#each ['event', 'state', 'command', 'actor'] as type}
              <marker id="arrow-{type}" class={type} viewBox="0 0 8 8" refX="2" refY="4" markerWidth="4" markerHeight="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 z" />
              </marker>
            {/each}
          </defs>
          {#each lines as { key, type, path } (key)}
            <path d={path} class={type} marker-end="url(#arrow-{type})" />
          {/each}
        </svg>

        <!-- Tick columns - click updates route but doesn't open panel -->
          {#each tickColumns as { tick, start, width, items } (tick)}
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div
              class="ht-tick-column"
              class:selected={activeTick === tick}
              style="left: {start * TICK_WIDTH}px; width: {width * TICK_WIDTH}px; height: {totalHeight}px;"
              onclick={() => {
                activeTick = tick;
                history.replaceState(
                  { view: "timeline", tick },
                  "",
                  `#timeline/tick-${tick}`
                );
              }}
            >
              <span class="ht-tick-label">@{tick}</span>
            </div>

            <!-- Elements in this tick -->
            {#each items as item (item.id)}
              {@const { id, element: el, place } = item}
              {@const fields = getExampleFields(el)}
              <button
                class="ht-element {el.type} {fresh.has(id) ? `fresh-${fresh.get(id)}` : ''}"
                class:selected={selectedElement === el || storyStep?.id === id}
                class:quiet={storyStep !== null && storyStep.id !== id && !storyStep.sources.includes(id)}
                style="
                  left: {(start + place) * TICK_WIDTH + (TICK_WIDTH - BOX_WIDTH) / 2}px;
                  top: {getLaneY(item) - BOX_HEIGHT / 2}px;
                  width: {BOX_WIDTH}px;
                  height: {BOX_HEIGHT}px;
                "
                title="{el.name} @{el.tick}"
                data-id={id}
                onclick={() => { selectElement(id, el); keepInSight(id, el.tick); }}
              >
                <div class="ht-element-header">
                  <span class="ht-symbol">{symbols[el.type]}</span>
                  <span class="ht-name">{el.name}</span>
                </div>
                {#if isActor(el)}
                  <div class="ht-actor-desc">
                    <div class="ht-actor-reads">reads: {el.readsView.join(', ') || '?'}</div>
                    {#if el.sendsCommand}
                      <div class="ht-actor-triggers">→ {el.sendsCommand}</div>
                    {/if}
                  </div>
                {:else if fields.length > 0}
                  <ul class="ht-fields">
                    {#each fields.slice(0, fields.length > MAX_FIELDS ? MAX_FIELDS - 1 : MAX_FIELDS) as field}
                      <li>{field}</li>
                    {/each}
                    {#if fields.length > MAX_FIELDS}
                      <li class="ht-fields-more">+{fields.length - MAX_FIELDS + 1} more</li>
                    {/if}
                  </ul>
                {/if}
                {#if isActor(el) && el.wireframes && el.wireframes.length > 0}
                  <span class="ht-wireframe-indicator" title="Wireframe">
                    <svg viewBox="0 0 16 16" fill="currentColor"><rect x="1" y="3" width="14" height="10" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="5" cy="7" r="1.5"/><path d="M3 11l3-3 2 2 4-4 3 3" stroke="currentColor" stroke-width="1" fill="none"/></svg>
                  </span>
                {/if}
              </button>
            {/each}
          {/each}
        </div>
      </div>
    </div>
    <!-- What is selected, next to the timeline. On a phone in front of it -->
    {#if selectedElement}
      <ElementPanel element={selectedElement} items={allItems} {connections} onGo={select} onClose={closeDetails} />
    {/if}
  </div>
</div>

<style>
  .horizontal-timeline {
    display: flex;
    flex-direction: column;
    height: calc(100dvh - var(--page-header-height));
    font-family: var(--font-mono);
    position: relative;
    overflow: hidden;
  }

  .ht-container.told {
    align-items: flex-end;
  }

  .ht-container.told .ht-scroll-area {
    height: 34%;
    margin-bottom: 5rem;
  }

  .ht-container {
    position: relative;
    display: flex;
    flex: 1;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }

  .ht-chapters {
    position: absolute;
    inset: 0 auto auto 0;
    z-index: 25;
    height: 40px;
    background: var(--bg-primary);
  }

  .ht-chapter-start {
    position: absolute;
    top: 0;
    width: 2px;
    margin-left: -1px;
    background: var(--color-chapter);
    opacity: 0.35;
    pointer-events: none;
  }

  .ht-lane-labels {
    flex-shrink: 0;
    width: 28px;
    position: sticky;
    left: 0;
    z-index: 20;
    background: var(--bg-secondary);
    border-right: 1px solid var(--border);
  }

  .ht-lane-label {
    position: absolute;
    left: 0;
    right: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    writing-mode: vertical-lr;
    text-orientation: mixed;
    font-size: 0.65em;
    font-weight: 600;
    border-bottom: 1px solid var(--border);
    text-align: center;
    white-space: nowrap;
  }

  .ht-lane-label span {
    max-height: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .ht-lane-label.actor { color: var(--text-secondary); }
  .ht-lane-label.center { color: var(--text-secondary); }
  .ht-lane-label.event { color: var(--text-event); }

  .ht-scroll-area {
    flex: 1;
    overflow: auto;
    -webkit-overflow-scrolling: touch;
    touch-action: pan-x pan-y;
    overscroll-behavior-x: contain;
  }

  /* Thicker scrollbars for desktop */
  .ht-scroll-area::-webkit-scrollbar {
    width: 12px;
    height: 12px;
  }

  .ht-scroll-area::-webkit-scrollbar-track {
    background: var(--bg-secondary);
    border-radius: 6px;
  }

  .ht-scroll-area::-webkit-scrollbar-thumb {
    background: var(--text-secondary);
    border-radius: 6px;
    border: 2px solid var(--bg-secondary);
  }

  .ht-scroll-area::-webkit-scrollbar-thumb:hover {
    background: var(--text-primary);
  }

  /* As wide as the canvas, so that the labels stay at the left all the way */
  .ht-content {
    display: flex;
    width: max-content;
    min-width: 100%;
  }

  .ht-canvas {
    position: relative;
    flex-shrink: 0;
    padding-bottom: 20px;
  }

  .ht-lane-bg {
    position: absolute;
    left: 0;
    right: 0;
    border-bottom: 1px solid var(--border);
  }

  .ht-lane-bg.actor { background: rgba(107, 114, 128, 0.05); }
  .ht-lane-bg.center { background: rgba(107, 114, 128, 0.1); }
  .ht-lane-bg.event { background: rgba(249, 115, 22, 0.05); }

  /* Under the cards, so that they can still be read where a line passes */
  .ht-lines {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 1;
    pointer-events: none;
  }

  .ht-lines > path {
    fill: none;
    stroke-width: 2.5;
  }

  .ht-lines .event { stroke: var(--text-event); }
  .ht-lines .state { stroke: var(--text-state); }
  .ht-lines .command { stroke: var(--text-command); }
  .ht-lines .actor { stroke: var(--text-secondary); }

  .ht-lines marker {
    stroke: none !important;
  }

  .ht-lines marker.event { fill: var(--text-event); }
  .ht-lines marker.state { fill: var(--text-state); }
  .ht-lines marker.command { fill: var(--text-command); }
  .ht-lines marker.actor { fill: var(--text-secondary); }

  .ht-tick-column {
    position: absolute;
    top: 0;
    border-right: 1px dashed var(--border);
    cursor: pointer;
    transition: background 0.15s;
  }

  .ht-tick-column:hover {
    background: rgba(122, 162, 247, 0.1);
  }

  .ht-tick-column.selected {
    background: rgba(122, 162, 247, 0.15);
  }

  .ht-tick-label {
    position: absolute;
    top: 4px;
    left: 50%;
    transform: translateX(-50%);
    font-size: 0.8em;
    color: var(--text-secondary);
  }

  .ht-element {
    position: absolute;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    justify-content: flex-start;
    gap: 0;
    border-radius: 6px;
    font-size: 0.9em;
    font-weight: 500;
    cursor: pointer;
    transition: transform 0.1s, box-shadow 0.1s;
    z-index: 1;
    padding: 0.4em 0.6em;
    text-align: left;
    overflow: hidden;
  }

  .ht-element:hover {
    transform: scale(1.03);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
    z-index: 2;
  }

  .ht-element.event {
    background: var(--color-event);
    border: 1px solid color-mix(in srgb, var(--color-event), black 20%);
    color: var(--text-primary);
  }

  .ht-element.command {
    background: var(--color-command);
    border: 1px solid color-mix(in srgb, var(--color-command), black 20%);
    color: var(--text-primary);
  }

  .ht-element.state {
    background: var(--color-state);
    border: 1px solid color-mix(in srgb, var(--color-state), black 20%);
    color: var(--text-primary);
  }

  .ht-element.actor {
    background: var(--color-actor);
    border: 1px solid color-mix(in srgb, var(--color-actor), black 20%);
    color: white;
  }

  .ht-element-header {
    display: flex;
    align-items: center;
    gap: 0.35em;
    padding-bottom: 0.15em;
    border-bottom: 1px solid rgba(0, 0, 0, 0.1);
    margin-bottom: 0.25em;
  }

  .ht-symbol {
    font-size: 1em;
    flex-shrink: 0;
  }

  .ht-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 600;
    font-size: 0.9em;
    line-height: 1.3;
  }

  .ht-fields {
    list-style: none;
    margin: 0;
    padding: 0;
    font-size: 0.8em;
    font-weight: 400;
    opacity: 0.9;
    flex: 1;
    overflow: hidden;
  }

  .ht-fields li {
    padding: 0;
    line-height: 1.35;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .ht-fields li::before {
    content: "• ";
    opacity: 0.7;
  }

  .ht-fields-more {
    font-style: italic;
    opacity: 0.7;
  }

  .ht-fields-more::before {
    content: "" !important;
  }

  .ht-actor-desc {
    line-height: 1.35;
    font-size: 0.8em;
    font-weight: 400;
    opacity: 0.95;
    flex: 1;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  .ht-actor-reads,
  .ht-actor-triggers {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .ht-actor-triggers {
    opacity: 0.85;
  }

  .ht-element.quiet {
    opacity: 0.3;
  }

  .ht-element.selected {
    transform: scale(1.1);
    box-shadow: 0 0 0 3px var(--color-command), 0 4px 12px rgba(0, 0, 0, 0.2);
    z-index: 10;
  }

  .ht-wireframe-indicator {
    position: absolute;
    top: 4px;
    right: 4px;
    display: flex;
    align-items: center;
    color: rgba(255, 255, 255, 0.7);
  }

  .ht-wireframe-indicator svg {
    width: 14px;
    height: 14px;
  }

</style>
