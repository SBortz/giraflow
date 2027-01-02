/** The time of the scene. It can run faster or stand still, and everything that moves waits for it */
type Step = (dt: number) => boolean;
const running = new Set<Step>();
export const clock = { now: 0 };

export function tick(dt: number) {
  clock.now += dt;
  for (const step of running) if (step(dt)) running.delete(step);
}
/** Runs a step with every tick until it says that it is done */
export const animate = (step: Step) => new Promise<void>(done => running.add(dt => { const over = step(dt); if (over) done(); return over; }));
export const until = (condition: () => boolean) => animate(condition);
export const wait = (seconds: number) => animate(dt => (seconds -= dt) <= 0);
/** From 0 to 1, slowly at both ends */
export function tween(seconds: number, draw: (k: number) => void) {
  let t = 0;
  return animate(dt => { t = Math.min(1, t + dt / seconds); draw(t * t * (3 - 2 * t)); return t === 1; });
}
