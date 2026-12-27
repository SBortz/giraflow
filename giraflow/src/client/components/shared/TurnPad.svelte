<!-- Turns the timeline in space. With one finger, because two are for zooming -->
<script lang="ts">
  interface Props {
    onTurn: (x: number, y: number) => void;
    /** A tap, or Enter */
    onNext: () => void;
  }

  let { onTurn, onNext }: Props = $props();

  let last: { x: number; y: number } | null = null;
  let hasMoved = false;

  function start(e: PointerEvent) {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    last = { x: e.clientX, y: e.clientY };
    hasMoved = false;
  }

  function move(e: PointerEvent) {
    if (!last) return;
    const [x, y] = [e.clientX - last.x, e.clientY - last.y];
    if (!hasMoved && Math.hypot(x, y) < 5) return;
    hasMoved = true;
    onTurn(x, y);
    last = { x: e.clientX, y: e.clientY };
  }

  function click() {
    if (!hasMoved) onNext();
    hasMoved = false;
  }
</script>

<button
  onpointerdown={start}
  onpointermove={move}
  onpointerup={() => (last = null)}
  onpointercancel={() => (last = null)}
  onclick={click}
  title="Drag to turn, click for the next angle"
  aria-label="Turn the timeline"
>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 4l6 3.5v7L12 18l-6-3.5v-7zM6 7.5l6 3.5 6-3.5M12 11v7" />
    <path d="M3 17c1.5 2.6 5 4.3 9 4.3s7.5-1.7 9-4.3M21 17l.3 2.8M21 17l-2.7.7" />
  </svg>
</button>

<style>
  button {
    position: absolute;
    right: 1rem;
    bottom: 1rem;
    z-index: 5;
    width: 3.5rem;
    height: 3.5rem;
    padding: 0.7rem;
    border: none;
    border-radius: 50%;
    background: var(--bg-card);
    color: var(--text-command);
    box-shadow: 0 0.25rem 1rem rgba(26, 29, 38, 0.2);
    cursor: grab;
    touch-action: none;
  }

  button:active {
    cursor: grabbing;
  }
</style>
