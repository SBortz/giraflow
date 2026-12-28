<script lang="ts">
  import { tick, untrack } from "svelte";
  import { elementKey, modelStore } from "../../stores/model.svelte";
  import { isEvent, isState, isCommand, isActor } from "../../lib/types";
  import type { Orientation } from "../../lib/types";
  import {
    arrangeItems,
    buildConnections,
    buildTimelineViewModel,
    filterItems,
    findParts,
    focusOn,
    partKey,
    type TimelineItem,
    type Wanted,
  } from "../../lib/models";
  import ElementDetails from "../shared/ElementDetails.svelte";
  import TimelineHorizontalView from "./TimelineHorizontalView.svelte";
  import Timeline3dView from "./Timeline3dView.svelte";
  import TimelineHeader from "../shared/TimelineHeader.svelte";
  import TimelineFilter from "../shared/TimelineFilter.svelte";
  import TimelineFocus from "../shared/TimelineFocus.svelte";
  import StoryPlayer from "../shared/StoryPlayer.svelte";
  import { tellStory } from "../../lib/story";
  import { closeWithBack } from "../../lib/back.svelte";
  import OrientationToggle from "../shared/OrientationToggle.svelte";

  const symbols: Record<string, string> = {
    event: "●",
    state: "◆",
    command: "▶",
    actor: "○",
  };

  const VIEW_KEY = 'giraflow-timeline-view';
  /** What somebody has chosen. Up to 0.6.0, "vertical" was stored for everybody who had only opened the page */
  function chosenView(): Orientation | null {
    const before = localStorage.getItem('giraflow-timeline-orientation');
    const stored = localStorage.getItem(VIEW_KEY) ?? (before === 'vertical' ? null : before);
    return (['vertical', 'horizontal', '3d'] as const).find((o) => o === stored) ?? null;
  }
  let orientation = $state<Orientation>(chosenView() ?? '3d');
  let prevOrientation = $state<Orientation>(chosenView() ?? '3d');

  function choose(next: Orientation) {
    orientation = next;
    localStorage.setItem(VIEW_KEY, next);
  }
  
  // Wheel mode: 'zoom' (default) or 'scroll'
  const savedWheelMode = typeof localStorage !== 'undefined'
    ? localStorage.getItem('giraflow-wheel-mode') as 'zoom' | 'scroll' | null
    : null;
  let wheelMode = $state<'zoom' | 'scroll'>(savedWheelMode || 'zoom');

  // Zoom level
  const savedZoom = typeof localStorage !== 'undefined'
    ? parseFloat(localStorage.getItem('giraflow-zoom') || '1')
    : 1;
  let zoomLevel = $state(Math.max(0.3, Math.min(2.0, savedZoom)));

  // Save preferences to localStorage
  $effect(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('giraflow-wheel-mode', wheelMode);
      localStorage.setItem('giraflow-zoom', String(zoomLevel));
    }
  });

  let activeTick = $state<number | null>(null);
  /** Which of the elements with this tick. The horizontal view and the address only know the tick */
  let chosenId = $state<string | null>(null);
  let activeId = $derived.by(() => {
    const isSameTick = timelineItems.some(i => i.id === chosenId && i.element.tick === activeTick);
    return isSameTick ? chosenId : `tick-${activeTick}`;
  });
  let detailContainer: HTMLElement | null = $state(null);
  let detailElements = $state<Map<string, HTMLElement>>(new Map());
  // Set flag immediately if there's a hash to navigate to
  let isProgrammaticScroll = window.location.hash.includes("timeline/tick-");
  let scrollEnd: ReturnType<typeof setTimeout> | undefined;

  /** Until it is there, the marked element does not follow the scrolling. An earlier scroll must not end that */
  function scrollThere(element: HTMLElement, behavior: ScrollBehavior) {
    isProgrammaticScroll = true;
    element.scrollIntoView({ behavior, block: "start" });
    clearTimeout(scrollEnd);
    scrollEnd = setTimeout(() => (isProgrammaticScroll = false), behavior === "smooth" ? 1000 : 100);
  }

  // Mobile side panel state
  let sidePanelOpen = $state(false);

  // Hovered lane state for full-column highlight
  let hoveredLane = $state<{ type: 'event' | 'actor' | 'center'; index: number } | null>(null);

  // Check if lane header should be shown (multiple lanes or named lanes)
  let shouldShowLaneHeader = $derived(() => {
    const hasMultipleSystems = laneConfig.eventSystems.length > 1;
    const hasMultipleRoles = laneConfig.actorRoles.length > 1;
    const hasNamedSystem = laneConfig.eventSystems.some(s => s !== '');
    const hasNamedRole = laneConfig.actorRoles.some(r => r !== '');
    return hasMultipleSystems || hasMultipleRoles || hasNamedSystem || hasNamedRole;
  });

  // The filter chooses among all items, and the lanes are those that are needed then
  let all = $derived(buildTimelineViewModel(modelStore.model));
  let connections = $derived(buildConnections(all.items));
  let parts = $derived(findParts(all.items, all.chapters));
  let focus = $derived(modelStore.focusId === null ? null : focusOn(modelStore.focusId, modelStore.isWholeWay, all.items, connections));
  let viewModel = $derived.by(() => {
    if (focus) return arrangeItems(focus.items);
    const chosen = new Set(parts.map(partKey).filter((key) => modelStore.timelineFilter.has(key)));
    return chosen.size > 0 ? arrangeItems(filterItems(all.items, connections, chosen, all.chapters), modelStore.model?.chapters) : all;
  });
  let timelineItems = $derived(viewModel.items);
  let laneConfig = $derived(viewModel.laneConfig);

  /** What somebody else has just changed, by item */
  let fresh = $derived.by(() => {
    const kinds = new Map<string, 'new' | 'changed'>();
    if (modelStore.fresh.size === 0) return kinds;
    for (const { id, element } of all.items) {
      const kind = modelStore.fresh.get(elementKey(element));
      if (kind) kinds.set(id, kind);
    }
    return kinds;
  });

  /** Where to go now. Whoever chose it gets it, also if it is filtered out. What only changed may stay hidden */
  let wanted = $derived.by((): Wanted | null => {
    const request = modelStore.wanted;
    if (!request) return null;
    const among = request.isChosen ? all.items : timelineItems;
    const items = among.filter((i) => request.keys.includes(elementKey(i.element)));
    return items.length > 0 ? { request, items, isChosen: request.isChosen } : null;
  });

  let handledRequest: unknown = null;
  $effect(() => {
    if (!wanted || storyId !== null || orientation !== 'vertical' || wanted.request === handledRequest) return;
    handledRequest = wanted.request;
    void goTo(wanted.items[0]);
  });

  /** By name, so that they stay closed when the model changes */
  let closedChapters = $state<ReadonlySet<string>>(new Set());
  let listed = $derived(
    viewModel.chapters.length > 0 ? viewModel.chapters : [{ id: 'all', number: 0, chapter: null, items: timelineItems }]
  );
  const isClosed = (part: (typeof listed)[number]) => part.chapter !== null && closedChapters.has(part.chapter.name);
  /** In the vertical timeline */
  let openItems = $derived(listed.flatMap((part) => (isClosed(part) ? [] : part.items)));

  function toggleChapter(name: string) {
    const next = new Set(closedChapters);
    if (!next.delete(name)) next.add(name);
    closedChapters = next;
  }

  function openChapterOf(id: string) {
    const part = listed.find((part) => part.items.some((i) => i.id === id));
    if (part && isClosed(part)) toggleChapter(part.chapter!.name);
  }

  /** The step that is told now. Null without a story */
  let storyId = $state<string | null>(null);
  let isInterrupted = $state(false);
  let story = $derived(storyId === null ? [] : tellStory(timelineItems, focus?.connections ?? connections, viewModel.chapters));
  let storyStep = $derived(story.find((s) => s.id === storyId) ?? null);

  closeWithBack(
    () => modelStore.focusId !== null,
    () => (modelStore.focusId = null)
  );
  closeWithBack(
    () => storyId !== null,
    () => (storyId = null)
  );

  /** From what is marked, or from the beginning */
  function startStory() {
    isInterrupted = false;
    const marked = timelineItems.find((i) => i.id === (markedId ?? (orientation === 'vertical' ? activeId : null)));
    storyId = (marked ?? timelineItems.find((i) => i.element.tick === activeTick) ?? timelineItems[0])?.id ?? null;
  }
  /** What is selected in the horizontal timeline or in space */
  let markedId = $state<string | null>(null);

  // The step may be gone, because somebody has changed the model or the filter
  $effect(() => {
    if (storyId !== null && !storyStep) storyId = null;
  });
  $effect(() => {
    if (!storyStep || orientation !== 'vertical') return;
    const { id, element } = storyStep;
    untrack(() => openChapterOf(id));
    void tick().then(() => scrollToDetail(id, element.tick));
  });

  // As high as the longest name needs
  let laneLabelHeight = $derived(() => {
    const allNames = [...laneConfig.eventSystems, ...laneConfig.actorRoles];
    const maxLength = Math.max(...allNames.map(name => (name || '').length), 0);
    // About 0.5rem for each character, from 3rem to 9rem
    return Math.min(9, Math.max(3, 1.5 + maxLength * 0.5));
  });

  // Calculate total width for the lane area
  let totalLaneWidth = $derived(laneConfig.totalLanes * laneConfig.laneWidth);

  // Calculate symbol padding based on position and lane index
  function getSymbolPadding(position: string, laneIndex: number): number {
    const config = laneConfig;
    const laneWidth = config.laneWidth;
    if (position === 'left') {
      // Events: lane 0 is outermost (leftmost), higher lanes are more to the right
      return laneIndex * laneWidth + 8;
    } else if (position === 'center') {
      // Commands/States: always in the center lane
      return config.eventLaneCount * laneWidth + 8;
    } else {
      // Actors: lane 0 is innermost (leftmost of actor lanes)
      return (config.eventLaneCount + 1 + laneIndex) * laneWidth + 8;
    }
  }

  // Generate CSS for dynamic lane backgrounds
  function generateLaneBackgroundCSS(): string {
    const config = laneConfig;
    const laneWidth = config.laneWidth;
    const eventLanes = config.eventLaneCount;
    const actorLanes = config.actorLaneCount;
    const totalLanes = config.totalLanes;
    const centerLaneIndex = eventLanes;

    // Build background layers
    const layers: string[] = [];
    const positions: string[] = [];
    const sizes: string[] = [];

    // Hatching for center lane only
    layers.push(`repeating-linear-gradient(
      -45deg,
      transparent,
      transparent 3px,
      rgba(107, 114, 128, 0.18) 3px,
      rgba(107, 114, 128, 0.18) 4px
    )`);
    positions.push(`${centerLaneIndex * laneWidth}px 0`);
    sizes.push(`${laneWidth}px 100%`);

    // Tint for all lanes
    for (let i = 0; i < totalLanes; i++) {
      layers.push(`linear-gradient(rgba(107, 114, 128, 0.05), rgba(107, 114, 128, 0.05))`);
      positions.push(`${i * laneWidth}px 0`);
      sizes.push(`${laneWidth}px 100%`);
    }

    // Vertical lines (one at each lane boundary + rightmost edge)
    for (let i = 0; i <= totalLanes; i++) {
      layers.push(`linear-gradient(rgba(107, 114, 128, 0.4), rgba(107, 114, 128, 0.4))`);
      positions.push(`${i * laneWidth - 1}px 0`);
      sizes.push(`2px 100%`);
    }

    return `
      background-image: ${layers.join(',\n      ')};
      background-position: ${positions.join(',\n      ')};
      background-size: ${sizes.join(',\n      ')};
      background-repeat: no-repeat;
    `;
  }

  // Generate CSS for faded lane backgrounds and lines in the header area
  function generateLaneLinesFadeCSS(): string {
    const config = laneConfig;
    const laneWidth = config.laneWidth;
    const eventLanes = config.eventLaneCount;
    const actorLanes = config.actorLaneCount;
    const totalLanes = config.totalLanes;
    const centerLaneIndex = eventLanes;

    const layers: string[] = [];
    const positions: string[] = [];
    const sizes: string[] = [];

    // Hatching for center lane
    layers.push(`repeating-linear-gradient(
      -45deg,
      transparent,
      transparent 3px,
      rgba(107, 114, 128, 0.18) 3px,
      rgba(107, 114, 128, 0.18) 4px
    )`);
    positions.push(`${centerLaneIndex * laneWidth}px 0`);
    sizes.push(`${laneWidth}px 100%`);

    // Tint for all lanes
    for (let i = 0; i < totalLanes; i++) {
      layers.push(`linear-gradient(rgba(107, 114, 128, 0.05), rgba(107, 114, 128, 0.05))`);
      positions.push(`${i * laneWidth}px 0`);
      sizes.push(`${laneWidth}px 100%`);
    }

    // Vertical lines (one at each lane boundary + rightmost edge)
    for (let i = 0; i <= totalLanes; i++) {
      layers.push(`linear-gradient(rgba(107, 114, 128, 0.4), rgba(107, 114, 128, 0.4))`);
      positions.push(`${i * laneWidth - 1}px 0`);
      sizes.push(`2px 100%`);
    }

    return `
      background-image: ${layers.join(', ')};
      background-position: ${positions.join(', ')};
      background-size: ${sizes.join(', ')};
      background-repeat: no-repeat;
    `;
  }

  function scrollToDetail(id: string, tick: number) {
    const element = document.getElementById(id);
    if (element) {
      activeTick = tick;
      chosenId = id;
      scrollThere(element, "smooth");
      element.classList.add("highlight-flash");
      setTimeout(() => element.classList.remove("highlight-flash"), 2000);
      // Update URL
      history.replaceState(
        { view: "timeline", tick },
        "",
        `#timeline/tick-${tick}`,
      );
      // Close panel on mobile after selection
      if (window.innerWidth <= 900) {
        sidePanelOpen = false;
      }
    }
  }

  /** @param show How this kind of the timeline goes to an item */
  async function goTo({ id, element }: TimelineItem, show = () => scrollToDetail(id, element.tick)) {
    // It may be filtered out
    if (!timelineItems.some((i) => i.id === id)) {
      modelStore.timelineFilter = new Set();
      modelStore.focusId = null;
    }
    if (orientation === 'vertical') openChapterOf(id);
    await tick();
    show();
  }

  /** Up and down in the list */
  function handleListKeys(event: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const index = openItems.findIndex(i => i.id === activeId);
    const next = openItems[Math.max(0, Math.min(openItems.length - 1, index + step))];
    if (!next) return;
    scrollToDetail(next.id, next.element.tick);
    document.querySelector<HTMLElement>(`.tl-master-item[data-id="${next.id}"]`)?.focus({ preventScroll: true });
  }

  // Scroll to activeTick when switching to vertical
  $effect(() => {
    if (prevOrientation !== 'vertical' && orientation === 'vertical' && activeTick !== null) {
      // Wait for DOM to render vertical view
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const element = document.getElementById(`tick-${activeTick}`);
          if (element) scrollThere(element, "instant");
        });
      });
    }
    prevOrientation = orientation;
  });

  // Register detail elements for intersection observer
  function registerDetailElement(el: HTMLElement, id: string) {
    detailElements.set(id, el);
    detailElements = new Map(detailElements);
    return {
      destroy() {
        detailElements.delete(id);
        detailElements = new Map(detailElements);
      },
    };
  }

  // Scroll-based highlighting - finds the topmost visible element on each scroll
  $effect(() => {
    if (!detailContainer || detailElements.size === 0) return;

    function updateActiveFromScroll() {
      // Skip during programmatic scrolling to avoid race conditions
      if (isProgrammaticScroll) return;

      const headerOffset = 168; // Page header (118px) + timeline header (~50px)
      let closestId: string | null = null;
      let closestDistance = Infinity;

      for (const [id, el] of detailElements) {
        const rect = el.getBoundingClientRect();
        const distanceFromTop = rect.top - headerOffset;

        // Element is visible (below header, above viewport end)
        if (distanceFromTop < 100 && rect.bottom > headerOffset) {
          if (Math.abs(distanceFromTop) < closestDistance) {
            closestDistance = Math.abs(distanceFromTop);
            closestId = id;
          }
        }
      }

      if (closestId !== null && closestId !== activeId) {
        const closestTick = timelineItems.find(i => i.id === closestId)?.element.tick ?? null;
        activeTick = closestTick;
        chosenId = closestId;
        // Update URL without adding history entry
        history.replaceState(
          { view: "timeline", tick: closestTick },
          "",
          `#timeline/tick-${closestTick}`,
        );

      }
    }

    window.addEventListener("scroll", updateActiveFromScroll, { passive: true });
    // No initial call - hash effect handles initialization

    return () => window.removeEventListener("scroll", updateActiveFromScroll);
  });

  // Keep master list in sync with activeTick
  $effect(() => {
    if (activeTick === null || !activeId || orientation !== 'vertical') return;
    // tick() to defer until after DOM updates
    requestAnimationFrame(() => {
      const masterItem = document.querySelector(
        `.tl-master-item[data-id="${activeId}"]`,
      ) as HTMLElement | null;
      const masterContainer = document.querySelector(".timeline-master");
      if (!masterItem || !masterContainer) return;
      const containerRect = masterContainer.getBoundingClientRect();
      const itemRect = masterItem.getBoundingClientRect();
      if (itemRect.top < containerRect.top || itemRect.bottom > containerRect.bottom) {
        masterContainer.scrollTo({
          top: masterItem.offsetTop - masterContainer.clientHeight / 2 + masterItem.clientHeight / 2,
          behavior: "instant",
        });
      }
    });
  });

  // Handle initial hash on mount - parse tick from URL (runs once when data loads)
  let hasInitializedFromHash = false;
  $effect(() => {
    if (hasInitializedFromHash) return;
    
    const hash = window.location.hash.slice(1);
    if (hash.startsWith("timeline/tick-") && timelineItems.length > 0) {
      const tick = parseInt(hash.replace("timeline/tick-", ""), 10);
      if (!isNaN(tick)) {
        hasInitializedFromHash = true;
        activeTick = tick;
        // Scroll to this tick in vertical view
        if (orientation === 'vertical') {
          requestAnimationFrame(() => {
            const el = document.getElementById(`tick-${tick}`);
            if (el) scrollThere(el, "instant");
          });
        }
      }
    } else if (timelineItems.length > 0 && activeTick === null) {
      hasInitializedFromHash = true;
      activeTick = timelineItems[0].element.tick;
    }
  });
</script>

{#snippet controls()}
  {#if storyId === null}
    <button class="ctrl-btn story" onclick={startStory} title="Tells the timeline step by step, from what is marked">
      <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5l12 7-12 7z" /></svg>
      Story
    </button>
  {/if}
  <TimelineFocus items={all.items} />
  {#if !focus}<TimelineFilter {parts} items={all.items} />{/if}
  <OrientationToggle {orientation} onChoose={choose} />
{/snippet}

{#if orientation === 'horizontal'}
  <TimelineHorizontalView {storyStep} bind:markedId {fresh} {wanted} {viewModel} allItems={all.items} {connections} shownConnections={focus?.connections ?? connections} {goTo} {controls} onTell={(id) => (storyId = id)} bind:activeTick bind:zoomLevel bind:wheelMode />
{:else if orientation === '3d'}
  <Timeline3dView {storyStep} bind:isInterrupted bind:markedId {viewModel} allItems={all.items} {connections} shownConnections={focus?.connections ?? connections} isFocused={focus !== null} {fresh} {wanted} {goTo} {controls} bind:activeTick onTell={(id) => (storyId = id)} onFailure={() => {
    // Whoever has chosen it is told why it does not work
    if (chosenView() !== '3d') orientation = 'vertical';
  }} />
{:else}
<TimelineHeader sticky count={viewModel.count} totalCount={all.count} countLabel="elements">
  {@render controls()}
</TimelineHeader>
<div class="timeline-master-detail">
  <!-- Mobile toggle button -->
  <button
    class="tl-panel-toggle"
    onclick={() => sidePanelOpen = !sidePanelOpen}
    aria-label={sidePanelOpen ? 'Close timeline panel' : 'Open timeline panel'}
  >
    {sidePanelOpen ? '✕' : '☰'}
  </button>

  <!-- Mobile overlay backdrop -->
  {#if sidePanelOpen}
    <button class="tl-panel-overlay" onclick={() => sidePanelOpen = false} aria-label="Close the list"></button>
  {/if}

  <!-- Master: Compact timeline on the left -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <aside class="timeline-master" class:open={sidePanelOpen} onkeydown={handleListKeys}>
    <div class="tl-master-content">
      {#if shouldShowLaneHeader()}
        <div class="tl-lane-header">
          <div class="tl-lane-labels-wrapper" style="padding-left: calc(0.75rem + 2rem + 0.5rem + 0.25rem);">
          <div class="tl-lane-labels" style="width: {totalLaneWidth}px; height: {laneLabelHeight()}rem;">
            <!-- Faded lane lines extending into header -->
            <div class="tl-lane-lines-fade" style="width: {totalLaneWidth}px; {generateLaneLinesFadeCSS()}"></div>
            <!-- Lane highlight in header area -->
            {#if hoveredLane}
              <div
                class="tl-lane-highlight-header {hoveredLane.type}"
                style="left: {(hoveredLane.type === 'event' ? hoveredLane.index : hoveredLane.type === 'center' ? laneConfig.eventLaneCount : laneConfig.eventLaneCount + 1 + hoveredLane.index) * laneConfig.laneWidth}px; width: {laneConfig.laneWidth}px;"
              ></div>
            {/if}
            {#each laneConfig.eventSystems as system, i}
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <div
                class="tl-lane-label event"
                style="left: {i * laneConfig.laneWidth}px; width: {laneConfig.laneWidth}px;"
                onmouseenter={() => hoveredLane = { type: 'event', index: i }}
                onmouseleave={() => hoveredLane = null}
              >
                {#if system}<span class="tl-lane-label-text">{system}</span>{/if}
                <div class="tl-lane-tooltip event">
                  <span class="tl-lane-tooltip-type">System</span>
                  <span class="tl-lane-tooltip-name">{system || 'Default'}</span>
                </div>
              </div>
            {/each}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div
              class="tl-lane-label center"
              style="left: {laneConfig.eventLaneCount * laneConfig.laneWidth}px; width: {laneConfig.laneWidth}px;"
              onmouseenter={() => hoveredLane = { type: 'center' as any, index: 0 }}
              onmouseleave={() => hoveredLane = null}
            >
              <div class="tl-lane-tooltip center">
                <span class="tl-lane-tooltip-name">Commands and views</span>
              </div>
            </div>
            {#each laneConfig.actorRoles as role, i}
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <div
                class="tl-lane-label actor"
                style="left: {(laneConfig.eventLaneCount + 1 + i) * laneConfig.laneWidth}px; width: {laneConfig.laneWidth}px;"
                onmouseenter={() => hoveredLane = { type: 'actor', index: i }}
                onmouseleave={() => hoveredLane = null}
              >
                {#if role}<span class="tl-lane-label-text">{role}</span>{/if}
                <div class="tl-lane-tooltip actor">
                  <span class="tl-lane-tooltip-type">Role</span>
                  <span class="tl-lane-tooltip-name">{role || 'Default'}</span>
                </div>
              </div>
            {/each}
          </div>
          </div>
        </div>
      {/if}
      <div
        class="tl-master-line"
        style="width: {totalLaneWidth}px; {shouldShowLaneHeader() ? `top: calc(0.375rem + 0.375rem + ${laneLabelHeight()}rem + 1px);` : ''} {generateLaneBackgroundCSS()}"
      >
        {#if hoveredLane}
          <div
            class="tl-lane-highlight {hoveredLane.type}"
            style="left: {(hoveredLane.type === 'event' ? hoveredLane.index : hoveredLane.type === 'center' ? laneConfig.eventLaneCount : laneConfig.eventLaneCount + 1 + hoveredLane.index) * laneConfig.laneWidth}px; width: {laneConfig.laneWidth}px;"
          ></div>
        {/if}
      </div>
      {#each listed as part (part.id)}
        {#if part.chapter}
          {@const { name } = part.chapter}
          <button
            class="tl-chapter"
            aria-expanded={!isClosed(part)}
            onclick={() => toggleChapter(name)}
            title={isClosed(part) ? 'Open this chapter' : 'Close this chapter'}
          >
            <span class="tl-chapter-number">{part.number}</span>
            <span class="tl-chapter-name">{name}</span>
            <span aria-hidden="true">{isClosed(part) ? `+${part.items.length}` : '−'}</span>
          </button>
        {/if}
      {#each isClosed(part) ? [] : part.items as { id, element: el, position, laneIndex } (id)}
        <button
          class="tl-master-item {fresh.has(id) ? `fresh-${fresh.get(id)}` : ''}"
          class:active={activeId === id}
          data-id={id}
          onclick={() => scrollToDetail(id, el.tick)}
        >
          <span class="tl-tick">@{el.tick}</span>
          <span
            class="tl-symbol {el.type}"
            style="width: {totalLaneWidth}px; padding-left: {getSymbolPadding(position, laneIndex)}px;"
          >{symbols[el.type]}</span>
          <span class="tl-name {el.type}">{el.name}</span>
          {#if isActor(el) && el.wireframes && el.wireframes.length > 0}
            <span class="tl-wireframe-indicator" title="Wireframe">
              <svg viewBox="0 0 16 16" fill="currentColor"><rect x="1" y="3" width="14" height="10" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="5" cy="7" r="1.5"/><path d="M3 11l3-3 2 2 4-4 3 3" stroke="currentColor" stroke-width="1" fill="none"/></svg>
            </span>
          {/if}
        </button>
      {/each}
      {/each}
    </div>
  </aside>

  <!-- Detail: Continuous stream on the right -->
  <main class="timeline-detail" bind:this={detailContainer}>
    {#each listed as part (part.id)}
      {#if part.chapter}
        {@const { name, note } = part.chapter}
        <button class="tl-chapter-title" aria-expanded={!isClosed(part)} onclick={() => toggleChapter(name)}>
          <h3><span class="tl-chapter-number">{part.number}</span> {name}</h3>
          {#if note}<p>{note}</p>{/if}
          {#if isClosed(part)}<p>{part.items.length} {part.items.length === 1 ? 'step' : 'steps'} hidden</p>{/if}
        </button>
      {/if}
    {#each isClosed(part) ? [] : part.items as { id, element: el, position } (id)}
      <section
        class="tl-detail-item tl-{position} {fresh.has(id) ? `fresh-${fresh.get(id)}` : ''}"
        {id}
        use:registerDetailElement={id}
      >
        <div class="tl-detail-header">
          <span class="tl-symbol {el.type}">{symbols[el.type]}</span>
          <span class="tl-tick">@{el.tick}</span>
          {#if isState(el) || isCommand(el)}
            <a class="tl-name tl-name-link {el.type}" href="#slice/{encodeURIComponent(el.name)}">{el.name}</a>
          {:else}
            <span class="tl-name {el.type}">{el.name}</span>
          {/if}
          {#if isEvent(el) && el.system}
            <span class="tl-lane-badge event">{el.system}</span>
          {/if}
          {#if isActor(el) && el.role}
            <span class="tl-lane-badge actor">{el.role}</span>
          {/if}
        </div>
        <div class="tl-detail-content">
          <ElementDetails element={el} items={all.items} {connections} onGo={(item) => goTo(item)} />
        </div>
      </section>
    {/each}
    {/each}
  </main>
</div>
{/if}

{#if storyStep}
  <StoryPlayer
    steps={story}
    current={storyStep.id}
    onStep={(id) => (storyId = id)}
    onClose={() => (storyId = null)}
    bind:isInterrupted
  />
{/if}

<style>
  .tl-chapter,
  .tl-chapter-title {
    width: 100%;
    border: none;
    color: white;
    background: var(--color-chapter);
    font-family: var(--font-sans);
    text-align: left;
    cursor: pointer;
  }

  .tl-chapter {
    position: relative;
    display: flex;
    gap: 0.5rem;
    margin: 0.4rem 0;
    padding: 0.4rem 0.75rem;
    border-radius: 0.4rem;
    font-size: 0.85rem;
    font-weight: 600;
  }

  .tl-chapter-name {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .tl-chapter-number {
    opacity: 0.75;
  }

  .tl-chapter-title {
    margin: 0 0 1rem;
    padding: 0.9rem 1.1rem;
    border-radius: 0.5rem;
  }

  .tl-detail-item + .tl-chapter-title {
    margin-top: 2rem;
  }

  .tl-chapter-title h3 {
    margin: 0;
    font-size: 1.15rem;
  }

  .tl-chapter-title p {
    margin: 0.25rem 0 0;
    font-size: 0.95rem;
  }

  .tl-chapter:hover,
  .tl-chapter-title:hover {
    background: var(--text-chapter);
  }

  .timeline-master-detail {
    display: flex;
    font-family: var(--font-mono);
    min-height: calc(100vh - var(--page-header-height) - 45px);
  }

  /* Master sidebar */
  .timeline-master {
    width: 30%;
    min-width: 280px;
    position: sticky;
    top: calc(var(--page-header-height) + 45px);
    align-self: flex-start;
    max-height: calc(100vh - var(--page-header-height) - 45px);
    overflow-y: auto;
    overflow-x: hidden;
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    box-shadow: var(--shadow-card);
    margin: 1.5rem 0 1.5rem 2rem;
  }

  .tl-master-content {
    position: relative;
    min-height: 100%;
  }

  .tl-lane-header {
    position: sticky;
    top: 0;
    z-index: 10;
    background: var(--bg-card);
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    padding: 0.375rem 0.5rem 0.375rem 0;
    gap: 0.5rem;
  }

  .tl-lane-labels-wrapper {
    flex: 1;
    min-width: 0;
  }

  .tl-lane-labels {
    position: relative;
    /* height is set dynamically via inline style based on max label length */
  }

  .tl-lane-lines-fade {
    position: absolute;
    top: 0;
    bottom: -0.5rem; /* extend past label area to connect with main lane lines */
    left: 0;
    pointer-events: none;
    mask-image: linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.3) 40%, rgba(0,0,0,1) 100%);
    -webkit-mask-image: linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.3) 40%, rgba(0,0,0,1) 100%);
  }

  .tl-lane-label {
    position: absolute;
    top: 0;
    height: 100%;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    overflow: visible;
    padding-bottom: 0.25rem;
    cursor: pointer;
    transition: background 0.15s;
  }


  .tl-lane-tooltip {
    position: absolute;
    top: 100%;
    left: 50%;
    transform: translateX(-50%) translateY(0.5rem);
    opacity: 0;
    visibility: hidden;
    transition: opacity 0.2s, visibility 0.2s;
    /* Glassmorphism - light mode */
    background: rgba(255, 255, 255, 0.95);
    backdrop-filter: blur(8px);
    border: 1px solid rgba(0, 0, 0, 0.1);
    border-radius: 0.5rem;
    padding: 0.5rem 0.75rem;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    white-space: nowrap;
    z-index: 20;
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    text-align: center;
  }

  /* Arrow pointing up */
  .tl-lane-tooltip::before {
    content: '';
    position: absolute;
    bottom: 100%;
    left: 50%;
    transform: translateX(-50%);
    border: 6px solid transparent;
    border-bottom-color: rgba(255, 255, 255, 0.95);
  }

  .tl-lane-label:hover .tl-lane-tooltip {
    opacity: 1;
    visibility: visible;
  }

  .tl-lane-tooltip-type {
    font-size: 0.6rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-secondary);
  }

  .tl-lane-tooltip-name {
    font-size: 0.8rem;
    font-weight: 600;
  }

  .tl-lane-tooltip.event .tl-lane-tooltip-name {
    color: var(--text-event);
  }

  .tl-lane-tooltip.actor .tl-lane-tooltip-name {
    color: var(--text-secondary);
  }

  .tl-lane-tooltip.center .tl-lane-tooltip-name {
    color: var(--text-primary);
  }

  .tl-lane-label-text {
    writing-mode: vertical-rl;
    text-orientation: mixed;
    transform: rotate(180deg);
    font-size: 0.65rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.02em;
    color: var(--text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    padding: 0.25rem 0.15rem;
    border-radius: 0.2rem;
    max-height: calc(100% - 4px);
  }

  .tl-lane-label.event .tl-lane-label-text {
    color: var(--text-event);
  }

  .tl-lane-label.center .tl-lane-label-text {
    color: var(--text-secondary);
  }

  .tl-lane-label.actor .tl-lane-label-text {
    color: var(--text-secondary);
  }

  .tl-master-line {
    position: absolute;
    /* top is set dynamically via inline style when header is shown */
    top: 0;
    bottom: 0;
    /* left padding (0.75rem) + tick width (2rem) + gap (0.5rem) + tick margin (0.25rem) = 3.5rem */
    left: calc(0.75rem + 2rem + 0.5rem + 0.25rem);
    pointer-events: none;
    z-index: 2;
  }

  .tl-lane-highlight {
    position: absolute;
    top: 0;
    bottom: 0;
    pointer-events: none;
    transition: opacity 0.15s;
  }

  .tl-lane-highlight.event {
    background: linear-gradient(
      to bottom,
      rgba(249, 115, 22, 0.15) 0%,
      rgba(249, 115, 22, 0.08) 100%
    );
  }

  .tl-lane-highlight.actor,
  .tl-lane-highlight.center {
    background: linear-gradient(
      to bottom,
      rgba(107, 114, 128, 0.15) 0%,
      rgba(107, 114, 128, 0.08) 100%
    );
  }

  .tl-lane-highlight-header {
    position: absolute;
    top: 0;
    bottom: -0.5rem; /* extend to connect with main highlight */
    pointer-events: none;
    z-index: 1;
  }

  .tl-lane-highlight-header.event {
    background: rgba(249, 115, 22, 0.12);
  }

  .tl-lane-highlight-header.actor,
  .tl-lane-highlight-header.center {
    background: rgba(107, 114, 128, 0.12);
  }

  .tl-master-item {
    display: flex;
    align-items: center;
    width: 100%;
    padding: 0.5rem 0.75rem;
    gap: 0.5rem;
    background: transparent;
    border: none;
    border-bottom: 1px solid var(--border);
    cursor: pointer;
    font-family: inherit;
    text-align: left;
    transition: background 0.15s;
  }

  .tl-master-item:last-child {
    border-bottom: none;
  }

  .tl-master-item:hover {
    background: var(--bg-secondary);
  }

  .tl-master-item.active {
    background: color-mix(in srgb, var(--color-command) 12%, var(--bg-card));
  }

  .tl-master-item .tl-tick {
    color: var(--text-secondary);
    font-size: 0.75rem;
    flex-shrink: 0;
    width: 2rem;
    text-align: right;
    margin-right: 0.25rem;
  }

  .tl-master-item .tl-symbol {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    font-size: 0.9rem;
    font-weight: bold;
    flex-shrink: 0;
    position: relative;
    z-index: 3;
  }

  .tl-master-item .tl-name {
    font-size: 0.8rem;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    flex: 1;
    margin-left: 0.25rem;
  }

  .tl-wireframe-indicator {
    display: flex;
    align-items: center;
    color: var(--text-secondary);
    flex-shrink: 0;
  }

  .tl-wireframe-indicator svg {
    width: 14px;
    height: 14px;
  }

  /* Detail area */
  .timeline-detail {
    flex: 1;
    min-width: 0; /* otherwise long lines make the page wider than a phone */
    padding: 3rem 2rem 50vh 1rem;
  }

  .tl-detail-item {
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    margin-bottom: 1rem;
    box-shadow: var(--shadow-card);
    overflow: hidden;
    scroll-margin-top: calc(var(--page-header-height) + 50px);
  }

  .tl-detail-item:last-child {
    margin-bottom: 0;
  }

  .tl-detail-header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.75rem 1rem;
    border-bottom: 1px solid var(--border);
    background: var(--bg-secondary);
  }

  .tl-detail-header .tl-symbol {
    font-size: 1.1rem;
    font-weight: bold;
    flex-shrink: 0;
  }

  .tl-detail-header .tl-tick {
    color: var(--text-secondary);
    font-size: 0.85rem;
    flex-shrink: 0;
  }

  .tl-detail-header .tl-name {
    font-weight: 600;
    font-size: 0.95rem;
  }

  .tl-detail-header .tl-name-link {
    text-decoration: none;
    cursor: pointer;
    transition: opacity 0.15s;
  }

  .tl-detail-header .tl-name-link:hover {
    text-decoration: underline;
    opacity: 0.8;
  }

  .tl-lane-badge {
    font-size: 0.7rem;
    font-weight: 500;
    padding: 0.15rem 0.4rem;
    border-radius: 0.75rem;
    margin-left: auto;
  }

  .tl-lane-badge.event {
    background: rgba(249, 115, 22, 0.15);
    color: var(--text-event);
    border: 1px solid rgba(249, 115, 22, 0.3);
  }

  .tl-lane-badge.actor {
    background: var(--bg-secondary);
    color: var(--text-secondary);
    border: 1px solid var(--border);
  }

  .tl-detail-content {
    padding: 1rem;
  }

  .tl-detail-content:empty {
    display: none;
  }

  /* Color classes */
  .tl-symbol.event {
    color: var(--text-event);
  }
  .tl-symbol.state {
    color: var(--text-state);
  }
  .tl-symbol.command {
    color: var(--text-command);
  }
  .tl-symbol.actor {
    color: var(--text-secondary);
  }

  .tl-name.event {
    color: var(--text-event);
  }
  .tl-name.state {
    color: var(--text-state);
  }
  .tl-name.actor {
    color: var(--text-secondary);
  }
  .tl-name.command {
    color: var(--text-command);
  }

  :global(.highlight-flash) {
    animation: flash 2s ease-out;
  }

  @keyframes flash {
    0%,
    20% {
      background: rgba(234, 179, 8, 0.25);
    }
    100% {
      background: transparent;
    }
  }

  /* Mobile panel toggle button - hidden by default on desktop */
  .tl-panel-toggle {
    display: none;
  }

  /* Mobile overlay - hidden by default */
  .tl-panel-overlay {
    display: none;
  }

  /* Mobile responsive styles */
  @media (max-width: 900px) {
    .timeline-master {
      position: fixed;
      left: 0;
      top: calc(var(--page-header-height) + 45px);
      bottom: 0;
      width: 300px;
      max-width: 85vw;
      margin: 0;
      border-radius: 0;
      border-left: none;
      border-top: none;
      border-bottom: none;
      transform: translateX(-100%);
      transition: transform 0.3s ease;
      z-index: 101;
    }

    .timeline-master.open {
      transform: translateX(0);
    }

    .tl-panel-overlay {
      display: block;
      border: none;
      position: fixed;
      inset: 0;
      top: calc(var(--page-header-height) + 45px);
      background: rgba(0, 0, 0, 0.5);
      z-index: 100;
    }

    .tl-panel-toggle {
      display: flex;
      align-items: center;
      justify-content: center;
      position: fixed;
      left: 1rem;
      bottom: 1rem;
      width: 3rem;
      height: 3rem;
      border-radius: 50%;
      background: var(--text-command);
      color: white;
      border: none;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
      font-size: 1.25rem;
      cursor: pointer;
      z-index: 102;
      transition: background 0.15s, transform 0.15s;
    }

    .tl-panel-toggle:hover {
      background: var(--text-command);
      transform: scale(1.05);
    }

    .tl-panel-toggle:active {
      transform: scale(0.95);
    }

    .timeline-detail {
      padding-top: 1rem;
      padding-left: 1rem;
      padding-right: 1rem;
    }
  }
</style>
