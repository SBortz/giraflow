<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import { isActor } from "../../lib/types";
  import type { TimelineElement } from "../../lib/types";
  import type { Connection, TimelineItem, TimelineViewModel } from "../../lib/models";
  import ElementDetails from "../shared/ElementDetails.svelte";
  import TimelineHeader from "../shared/TimelineHeader.svelte";

  // Props
  interface Props {
    /** What is shown */
    viewModel: TimelineViewModel;
    allItems: TimelineItem[];
    connections: Connection[];
    /** Shows an item, also if it is filtered out until then */
    goTo: (item: TimelineItem, show: () => void) => void;
    controls: Snippet;
    activeTick: number | null;
    zoomLevel: number;
    wheelMode: 'zoom' | 'scroll';
  }

  let {
    viewModel,
    allItems,
    connections,
    goTo,
    controls,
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

  // Group items by tick. Elements in the same lane stand side by side, so a tick can be several places wide
  let tickColumns = $derived.by(() => {
    const tickMap = new Map<number, typeof timelineItems>();
    for (const item of timelineItems) {
      const tick = item.element.tick;
      if (!tickMap.has(tick)) {
        tickMap.set(tick, []);
      }
      tickMap.get(tick)!.push(item);
    }
    let start = 0;
    return Array.from(tickMap.entries(), ([tick, items]) => {
      const perLane = new Map<string, number>();
      const placed = items.map(item => {
        const lane = `${item.position}-${item.laneIndex}`;
        const place = perLane.get(lane) ?? 0;
        perLane.set(lane, place + 1);
        return { ...item, place, lane };
      });
      const width = Math.max(...perLane.values());
      const column = {
        tick,
        start,
        width,
        // Lanes with fewer elements are centered
        items: placed.map(item => ({ ...item, place: item.place + (width - perLane.get(item.lane)!) / 2 })),
      };
      start += width;
      return column;
    });
  });
  let placeCount = $derived(tickColumns.reduce((sum, column) => sum + column.width, 0));

  // Layout — scaled by zoom
  const LABEL_WIDTH = 28;
  const LANES_TOP = 24; // Space above lanes for tick labels
  const BASE_TICK_WIDTH = 200;
  const BASE_LANE_HEIGHT = 100;
  const BASE_BOX_WIDTH = 180;
  const BASE_BOX_HEIGHT = 84;

  let TICK_WIDTH = $derived(Math.round(BASE_TICK_WIDTH * zoomLevel));
  let LANE_HEIGHT = $derived(Math.round(BASE_LANE_HEIGHT * zoomLevel));
  let BOX_WIDTH = $derived(Math.round(BASE_BOX_WIDTH * zoomLevel));
  let BOX_HEIGHT = $derived(Math.round(BASE_BOX_HEIGHT * zoomLevel));
  const MAX_FIELDS = 3;
  const MAX_VALUE_LENGTH = 15;

  // Format a value for display
  function formatValue(value: any): string {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (Array.isArray(value)) return `[${value.length}]`;
    if (typeof value === 'object') return '{...}';
    if (typeof value === 'string') {
      return value.length > MAX_VALUE_LENGTH 
        ? value.slice(0, MAX_VALUE_LENGTH) + '…' 
        : value;
    }
    return String(value);
  }

  // Get example fields with values from element
  function getExampleFields(el: TimelineElement): string[] {
    const example = (el as any).example;
    if (!example || typeof example !== 'object') return [];
    return Object.entries(example).map(([key, value]) => {
      return `${key}: ${formatValue(value)}`;
    });
  }

  // Calculate lane Y positions
  // Order: Actors (top) → Commands/States (middle) → Events (bottom)
  function getLaneY(position: string, laneIndex: number): number {
    const actorLaneCount = laneConfig.actorRoles.length;
    const eventLaneCount = laneConfig.eventSystems.length;

    if (position === 'right') { // Actors at top
      return LANES_TOP + laneIndex * LANE_HEIGHT + LANE_HEIGHT / 2;
    } else if (position === 'center') { // Commands/States in middle
      return LANES_TOP + actorLaneCount * LANE_HEIGHT + LANE_HEIGHT / 2;
    } else { // Events at bottom
      return LANES_TOP + (actorLaneCount + 1 + laneIndex) * LANE_HEIGHT + LANE_HEIGHT / 2;
    }
  }

  /** Lines between the cards of what is selected and what it is connected with */
  let lines = $derived.by(() => {
    if (!selectedElement || !selected) return [];
    const places = new Map(
      tickColumns.flatMap(({ start, items }) =>
        items.map(({ id, place, position, laneIndex }) => [
          id,
          { x: (start + place + 0.5) * TICK_WIDTH, y: getLaneY(position, laneIndex) },
        ])
      )
    );
    return connections
      .filter(({ from, to }) => from === selected!.id || to === selected!.id)
      .flatMap(({ from, to, type }) => {
        const [a, b] = [places.get(from), places.get(to)];
        return a && b ? [{ key: `${from} ${to}`, type, path: lineBetween(a, b) }] : [];
      });
  });

  /** From the right side of a card to the left side of the other, or straight up and down in the same column */
  function lineBetween(a: { x: number; y: number }, b: { x: number; y: number }): string {
    if (b.x - a.x < BOX_WIDTH) {
      const side = Math.sign(b.y - a.y) || 1;
      return `M${a.x},${a.y + (side * BOX_HEIGHT) / 2} L${b.x},${b.y - (side * BOX_HEIGHT) / 2 - side * 6}`;
    }
    const [x1, x2] = [a.x + BOX_WIDTH / 2, b.x - BOX_WIDTH / 2 - 6];
    const bend = Math.max(TICK_WIDTH / 3, Math.min((x2 - x1) / 2, TICK_WIDTH));
    return `M${x1},${a.y} C${x1 + bend},${a.y} ${x2 - bend},${b.y} ${x2},${b.y}`;
  }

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
    const height = (scrollAreaEl.clientHeight - LANES_TOP - SCROLLBAR) / (lanes * BASE_LANE_HEIGHT);
    const width = (scrollAreaEl.clientWidth - LABEL_WIDTH - 50) / (placeCount * BASE_TICK_WIDTH);
    zoomTo(Math.floor(Math.min(1, height, width >= 0.6 ? width : 1) * 100) / 100);
  }

  function select(item: TimelineItem) {
    goTo(item, () => {
      selectElement(item.id, item.element);
      scrollToTick(item.element.tick, true);
    });
  }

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

  <div class="ht-container">
    <!-- Scrollable timeline area -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class="ht-scroll-area"
      bind:this={scrollAreaEl}
      onmousedown={handleMouseDown}
      onmousemove={handleMouseMove}
      onmouseup={handleMouseUp}
      onmouseleave={handleMouseLeave}
      oncontextmenu={(e) => e.preventDefault()}
      onscroll={updateActiveTickFromScroll}
    >
      <div class="ht-content">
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
            {#each items as { id, element: el, position, laneIndex, place } (id)}
              {@const fields = getExampleFields(el)}
              <button
                class="ht-element {el.type}"
                class:selected={selectedElement === el}
                style="
                  left: {(start + place) * TICK_WIDTH + (TICK_WIDTH - BOX_WIDTH) / 2}px;
                  top: {getLaneY(position, laneIndex) - BOX_HEIGHT / 2}px;
                  width: {BOX_WIDTH}px;
                  height: {BOX_HEIGHT}px;
                "
                title="{el.name} @{el.tick}"
                onclick={() => selectElement(id, el)}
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
      <aside class="ht-detail-panel">
        <div class="ht-detail-header">
          <div class="ht-detail-title">
            <span class="ht-detail-symbol {selectedElement.type}">{symbols[selectedElement.type]}</span>
            <span class="ht-detail-name">{selectedElement.name}</span>
            <span class="ht-detail-tick">@{selectedElement.tick}</span>
          </div>
          <div class="ht-detail-actions">
            <span class="ht-esc-hint">esc</span>
            <button class="ht-detail-close" onclick={closeDetails} title="Close (Esc)" aria-label="Close">✕</button>
          </div>
        </div>
        <div class="ht-detail-content">
          <ElementDetails element={selectedElement} items={allItems} onGo={select} />
        </div>
      </aside>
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

  .ht-container {
    display: flex;
    flex: 1;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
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

  .ht-element.selected {
    transform: scale(1.1);
    box-shadow: 0 0 0 3px var(--color-command), 0 4px 12px rgba(0, 0, 0, 0.2);
    z-index: 10;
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
