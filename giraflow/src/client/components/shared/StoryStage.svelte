<!-- The step of the story that is told now, large, with what has led to it. Each of them comes from its place in the
     timeline below and goes back there -->
<script lang="ts">
  import type { Connection, TimelineItem } from '../../lib/models';
  import type { StoryStep } from '../../lib/story';
  import { getDetailLines } from '../../lib/card-text';
  import { type Device, DEVICES, deviceOf, isImage, latest, loadWireframe, momentOf, pageAt, SANDBOX } from '../../lib/wireframes';
  import { modelStore, wireframeReloadSignal } from '../../stores/model.svelte';

  interface Place {
    x: number;
    y: number;
    width: number;
    height: number;
  }

  interface Props {
    step: StoryStep;
    items: TimelineItem[];
    connections: Connection[];
    /** Where an item is in the timeline behind, in pixels of this stage */
    placeOf: (id: string) => Place | null;
    /** Changes when the places have changed */
    version: unknown;
    /** What is taken at the top, in pixels */
    above?: number;
  }

  let { step, items, connections, placeOf, version, above = 0 }: Props = $props();

  const MAX_SOURCES = 3;
  const LINES = 9;
  /** The timeline is below */
  const SHARE = 0.6;
  const symbols = { event: '●', state: '◆', command: '▶', actor: '○' };

  let width = $state(0);
  let height = $state(0);
  let isNarrow = $derived(width < 700);

  interface Actor {
    item: TimelineItem;
    isNow: boolean;
    /** Of the middle */
    x: number;
    y: number;
    scale: number;
    /** Before it is scaled */
    width: number;
    height: number;
    screen: Screen | null;
  }
  type Screen = { device: Device; html: string } | { device: Device; image: string };

  // --- What is on the screens ---

  let screens = $state.raw<ReadonlyMap<string, Screen>>(new Map());

  async function loadScreen(item: TimelineItem, version: number): Promise<Screen | null> {
    if (item.element.type !== 'actor' || !item.element.wireframes?.[0]) return null;
    const src = modelStore.getWireframePath(item.element.wireframes[0]);
    if (isImage(src)) return { device: 'phone', image: latest(src, version) };
    const own = modelStore.wireframeDrafts.get(src)?.text ?? modelStore.editedWireframes[src];
    const text = own ?? (await loadWireframe(latest(src, version)).then(r => (r.status === 'there' ? r.text : undefined)));
    if (text === undefined) return null;
    return { device: deviceOf(text) ?? 'desktop', html: pageAt(text, src, momentOf(item.id, items, connections)) };
  }

  $effect(() => {
    let isStale = false;
    // Again when somebody changes one of them
    const version = wireframeReloadSignal.value;
    // All at once, so that nobody has to wait in the middle of the story
    void Promise.all(items.map(async item => [item.id, await loadScreen(item, version)] as const)).then(all => {
      if (!isStale) screens = new Map(all.flatMap(([id, screen]) => (screen ? [[id, screen] as const] : [])));
    });
    return () => (isStale = true);
  });

  // --- Who stands where ---

  const CARD = { width: 320, line: 21, head: 58 };

  function sizeOf(item: TimelineItem, screen: Screen | null) {
    if (screen) return DEVICES[screen.device];
    return { width: CARD.width, height: CARD.head + Math.max(1, getDetailLines(item.element, LINES).length) * CARD.line + 14 };
  }

  let actors = $derived.by((): Actor[] => {
    const now = items.find(i => i.id === step.id);
    if (!now || width === 0) return [];
    const room = { width, height: height * SHARE - above };
    const sources = isNarrow ? [] : step.sources.slice(0, MAX_SOURCES).flatMap(id => items.find(i => i.id === id) ?? []);
    const place = (item: TimelineItem, isNow: boolean, x: number, y: number, most: { width: number; height: number }): Actor => {
      const screen = screens.get(item.id) ?? null;
      const size = sizeOf(item, screen);
      const scale = Math.min(most.width / size.width, most.height / size.height, screen ? 1 : 1.35);
      return { item, isNow, x, y, scale, ...size, screen };
    };
    const middle = above + room.height / 2;
    const list = sources.map((item, i) =>
      place(item, false, room.width * 0.26, above + (room.height * (i + 0.5)) / sources.length, {
        width: room.width * 0.26,
        height: Math.min(room.height * 0.62, (room.height * 0.9) / sources.length),
      })
    );
    const x = sources.length > 0 ? room.width * 0.62 : room.width / 2;
    list.push(place(now, true, x, middle, { width: room.width * (isNarrow ? 0.8 : 0.36), height: room.height * 0.88 }));
    return list;
  });

  // --- How they are connected ---

  /** Where the button is on a screen, told by the page itself */
  let buttons = $state.raw<ReadonlyMap<string, { x: number; y: number }>>(new Map());
  let root: HTMLDivElement;

  function hear({ data, source }: MessageEvent) {
    if (data?.giraflow !== 'button' || typeof data.x !== 'number' || typeof data.y !== 'number') return;
    const page = [...root.querySelectorAll('iframe')].find(p => p.contentWindow === source);
    if (page?.dataset.id) buttons = new Map(buttons).set(page.dataset.id, { x: data.x, y: data.y });
  }

  let arrows = $derived.by(() => {
    const now = actors.find(a => a.isNow);
    if (!now) return [];
    const end = { x: now.x - (now.width * now.scale) / 2 - 14, y: now.y };
    return actors
      .filter(a => !a.isNow)
      .map(({ item, x, y, scale, width: w, height: h, screen }) => {
        const button = screen && buttons.get(item.id);
        const start = button
          ? { x: x + (button.x - w / 2) * scale, y: y + (button.y - h / 2) * scale }
          : { x: x + (w * scale) / 2, y };
        const bend = Math.max(40, (end.x - start.x) / 2);
        return {
          id: item.id,
          type: button ? 'command' : item.element.type,
          head: `M${end.x - 4},${end.y - 9} l16,9 l-16,9 z`,
          path: `M${start.x},${start.y} C${start.x + bend},${start.y} ${end.x - bend},${end.y} ${end.x},${end.y}`,
        };
      });
  });

  /** From the large one to its place */
  let beam = $derived.by(() => {
    void version;
    const now = actors.find(a => a.isNow);
    const place = now && placeOf(now.item.id);
    if (!now || !place) return null;
    const isBelow = place.y > now.y + (now.height * now.scale) / 2;
    if (!isBelow) return null;
    const half = (now.width * now.scale) / 2;
    const bottom = now.y + (now.height * now.scale) / 2;
    return {
      type: now.item.element.type,
      points: `${now.x - half},${bottom} ${now.x + half},${bottom} ${place.x + place.width},${place.y} ${place.x},${place.y}`,
    };
  });

  /** A tap on the button, right before the story goes on to what comes of it */
  $effect(() => {
    const { id, duration } = step;
    const timer = setTimeout(() => {
      root.querySelector<HTMLIFrameElement>(`iframe[data-id="${id}"]`)?.contentWindow?.postMessage({ giraflow: 'press' }, '*');
    }, duration - 700);
    return () => clearTimeout(timer);
  });

  /** Between the place in the timeline and the stage */
  function travel(node: Element, { id, delay = 0 }: { id: string; delay?: number }) {
    const actor = actors.find(a => a.item.id === id);
    const place = placeOf(id);
    const style = getComputedStyle(node);
    const [x, y, scale] = ['--x', '--y', '--scale'].map(name => Number.parseFloat(style.getPropertyValue(name)));
    const from = place && {
      x: place.x + place.width / 2,
      y: place.y + place.height / 2,
      scale: place.width / (actor?.width ?? Number.parseFloat(style.width)),
    };
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    return {
      delay: isCalm ? 0 : delay,
      duration: isCalm ? 0 : 650,
      easing: (t: number) => 1 - (1 - t) ** 3,
      css: (t: number, u: number) =>
        from
          ? `opacity: ${Math.min(1, t * 2.5)}; --x: ${x * t + from.x * u}px; --y: ${y * t + from.y * u}px; --scale: ${scale * t + from.scale * u}`
          : `opacity: ${t}`,
    };
  }
</script>

<svelte:window onmessage={hear} />

<div class="stage" bind:this={root} bind:clientWidth={width} bind:clientHeight={height} aria-hidden="true">
  <svg {width} {height}>
    {#if beam}
      {#key step.id}<polygon class="beam {beam.type}" points={beam.points} />{/key}
    {/if}
  </svg>

  {#each actors as { item, isNow, x, y, scale, width: w, height: h, screen } (item.id)}
    <div
      class="thing {item.element.type}"
      class:now={isNow}
      class:device={screen !== null}
      style="--x: {x}px; --y: {y}px; --scale: {scale}; width: {w}px; height: {h}px"
      in:travel={{ id: item.id, delay: step.sources.length > 0 && isNow ? 550 : 0 }}
      out:travel={{ id: item.id }}
    >
      {#if screen}
        <div class="body {screen.device}">
          {#if 'html' in screen}
            <iframe title={item.element.name} srcdoc={screen.html} sandbox={SANDBOX} tabindex="-1" data-id={item.id}></iframe>
          {:else}
            <img src={screen.image} alt="" />
          {/if}
        </div>
        <p class="owner" style="font-size: {15 / scale}px">○ {item.element.name}</p>
      {:else}
        <h3>{symbols[item.element.type]} {item.element.name}</h3>
        <pre>{getDetailLines(item.element, LINES).join('\n')}</pre>
      {/if}
    </div>
  {/each}

  <svg class="arrows" {width} {height}>
    {#each arrows as { id, type, path, head } (`${step.id} ${id}`)}
      <path d={path} class="arrow {type}" pathLength="1" />
      <path d={head} class="head {type}" />
    {/each}
  </svg>
</div>

<style>
  .stage {
    position: absolute;
    inset: 0;
    z-index: 4;
    overflow: hidden;
    pointer-events: none;
  }

  svg {
    position: absolute;
    inset: 0;
  }

  .thing {
    position: absolute;
    top: 0;
    left: 0;
    padding: 0.8rem 1rem;
    border-radius: 0.6rem;
    box-shadow: 0 1rem 3rem rgba(26, 29, 38, 0.25);
    color: var(--text-primary);
    font-family: var(--font-mono);
    transform: translate(-50%, -50%) translate(var(--x), var(--y)) scale(var(--scale));
    transition: transform 0.7s cubic-bezier(0.3, 0, 0.2, 1), opacity 0.7s;
  }

  .thing:not(.now) {
    opacity: 0.8;
  }

  .thing.event { background: var(--color-event); }
  .thing.state { background: var(--color-state); }
  .thing.command { background: var(--color-command); }
  .thing.actor:not(.device) {
    background: var(--color-actor);
    color: white;
  }

  .thing.device {
    padding: 0;
    background: none;
    box-shadow: none;
  }

  h3 {
    overflow: hidden;
    margin-bottom: 0.5rem;
    padding-bottom: 0.45rem;
    border-bottom: 1px solid color-mix(in srgb, currentColor 25%, transparent);
    font-size: 1.05rem;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  pre {
    overflow: hidden;
    font: inherit;
    font-size: 0.85rem;
    line-height: 21px;
    text-overflow: ellipsis;
  }

  .body {
    width: 100%;
    height: 100%;
    overflow: hidden;
    border-radius: 34px;
    background: white;
    outline: 18px solid #1f2430;
    box-shadow: 0 2rem 6rem 18px rgba(26, 29, 38, 0.35);
  }

  .body.phone { border-radius: 48px; }
  .body.desktop { border-radius: 14px; }

  iframe,
  img {
    display: block;
    width: 100%;
    height: 100%;
    border: none;
    object-fit: contain;
  }

  .owner {
    color: var(--text-primary);
    position: absolute;
    top: calc(100% + 1.6em);
    width: 100%;
    font-weight: 600;
    text-align: center;
  }

  .beam {
    opacity: 0.13;
    animation: light 0.6s 1s backwards;
  }

  .beam.event { fill: var(--color-event); }
  .beam.state { fill: var(--color-state); }
  .beam.command { fill: var(--color-command); }
  .beam.actor { fill: var(--color-actor); }

  .arrow {
    fill: none;
    stroke-width: 4;
    stroke-dasharray: 1;
    animation: draw 0.7s 0.35s ease-in-out backwards;
  }

  .head {
    animation: light 0.25s 0.95s backwards;
  }

  .arrow.event { stroke: var(--text-event); }
  .arrow.state { stroke: var(--text-state); }
  .arrow.command { stroke: var(--text-command); }
  .arrow.actor { stroke: var(--text-secondary); }
  .head.event { fill: var(--text-event); }
  .head.state { fill: var(--text-state); }
  .head.command { fill: var(--text-command); }
  .head.actor { fill: var(--text-secondary); }

  @keyframes draw {
    from { stroke-dashoffset: 1; }
    to { stroke-dashoffset: 0; }
  }

  @keyframes light {
    from { opacity: 0; }
  }
</style>
