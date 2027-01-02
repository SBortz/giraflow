<!-- What of the timeline is shown, and the story. How it looks is up to Timeline3dView -->
<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { elementKey, modelStore } from '../../stores/model.svelte';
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
  } from '../../lib/models';
  import { closeWithBack } from '../../lib/back.svelte';
  import { hearPage, isSteered, tellPage } from '../../lib/steering';
  import { tellStory } from '../../lib/story';
  import Findings from '../shared/Findings.svelte';
  import StoryBar from '../shared/StoryBar.svelte';
  import StoryPlayer from '../shared/StoryPlayer.svelte';
  import TimelineFilter from '../shared/TimelineFilter.svelte';
  import TimelineFocus from '../shared/TimelineFocus.svelte';
  import Timeline3dView from './Timeline3dView.svelte';

  // The filter chooses among all items, and the lanes are those that are needed then
  let all = $derived(buildTimelineViewModel(modelStore.model));
  let connections = $derived(buildConnections(all.items));
  let parts = $derived(findParts(all.items, all.chapters));
  let focus = $derived(modelStore.focusId === null ? null : focusOn(modelStore.focusId, modelStore.isWholeWay, all.items, connections));
  let viewModel = $derived.by(() => {
    if (focus) return arrangeItems(focus.items);
    const chosen = new Set(parts.map(partKey).filter(key => modelStore.timelineFilter.has(key)));
    return chosen.size > 0
      ? arrangeItems(filterItems(all.items, connections, chosen, all.chapters), modelStore.model?.chapters)
      : all;
  });
  let items = $derived(viewModel.items);

  /** Where somebody is. The address knows it, so it can be shared and is still there after another tab */
  const inAddress = window.location.hash.match(/^#timeline\/tick-(-?\d+)$/);
  let activeTick = $state(inAddress ? Number(inAddress[1]) : null);
  $effect(() => {
    if (activeTick === null && items.length > 0) activeTick = items[0].element.tick;
  });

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
    const among = (request.isChosen ? all.items : items).filter(i => request.keys.includes(elementKey(i.element)));
    return among.length > 0 ? { request, items: among, isChosen: request.isChosen } : null;
  });

  /** What is selected */
  let markedId = $state<string | null>(null);
  /** The step that is told now. Null without a story */
  let storyId = $state<string | null>(null);
  let isInterrupted = $state(false);
  let isPlaying = $state(true);
  let story = $derived(storyId === null ? [] : tellStory(items, focus?.connections ?? connections, viewModel.chapters));
  let storyStep = $derived(story.find(s => s.id === storyId) ?? null);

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
    const start = items.find(i => i.id === markedId) ?? items.find(i => i.element.tick === activeTick) ?? items[0];
    storyId = start?.id ?? null;
  }

  /** Somebody has chosen a step. If the page around it tells the story, it hears about it */
  function goToStep(id: string) {
    storyId = id;
    const element = items.find(i => i.id === id)?.element;
    if (isSteered && element) tellPage('go', { tick: element.tick, name: element.name });
  }

  onMount(() =>
    hearPage(({ giraflow, tick, name, isPlaying: plays }) => {
      if (!isSteered || giraflow !== 'at') return;
      const there = items.filter(i => i.element.tick === tick);
      storyId = (there.find(i => i.element.name === name) ?? there[0])?.id ?? storyId;
      if (typeof plays === 'boolean') isPlaying = plays;
    })
  );
  // Then there is nothing but the story
  $effect(() => {
    if (isSteered && storyId === null) startStory();
  });

  // The step may be gone, because somebody has changed the model or the filter
  $effect(() => {
    if (storyId !== null && !storyStep) storyId = null;
  });

  async function goTo({ id }: TimelineItem, show: () => void) {
    // It may be filtered out
    if (!items.some(i => i.id === id)) {
      modelStore.timelineFilter = new Set();
      modelStore.focusId = null;
    }
    await tick();
    show();
  }
</script>

{#snippet controls()}
  {#if storyId === null}<Findings items={all.items} />{/if}
  {#if storyId === null}
    <button class="ctrl-btn story" onclick={startStory} title="Tells the timeline step by step, from what is marked">
      <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5l12 7-12 7z" /></svg>
      Story
    </button>
  {/if}
  <TimelineFocus items={all.items} />
  {#if !focus && !modelStore.embedded}<TimelineFilter {parts} items={all.items} />{/if}
{/snippet}

{#if isSteered && storyStep}
  <StoryBar chapters={viewModel.chapters} steps={story} current={storyStep.id} onStep={goToStep} bind:isPlaying />
{/if}

<Timeline3dView
  {viewModel}
  allItems={all.items}
  {connections}
  shownConnections={focus?.connections ?? connections}
  isFocused={focus !== null}
  {fresh}
  {wanted}
  {storyStep}
  {goTo}
  {controls}
  onTell={goToStep}
  onStory={startStory}
  bind:isInterrupted
  bind:markedId
  bind:activeTick
/>

{#if storyStep && !isSteered}
  <StoryPlayer
    steps={story}
    current={storyStep.id}
    onStep={goToStep}
    onClose={() => (storyId = null)}
    bind:isInterrupted
  />
{/if}
