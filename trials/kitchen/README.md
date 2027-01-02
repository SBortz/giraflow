# The Trial Kitchen

What came out when one agent built each slice of [the small kitchen](../../example-giraflows/kitchen.giraflow.json), without seeing the code of the others. The story behind it is in [Building it with your AI](../../docs/building.md). [See it run](https://giraflow.dev/landing/trial-kitchen/scene.html).

| | |
|---|---|
| `src/slices`, `src/pages` | Built by seven agents, one slice each. Only the path of an import is different |
| `questions` | What they asked, and what they assumed. Nobody has answered them yet |
| `src/events.ts`, `src/kitchen.ts`, `src/main.ts`, `test` | What holds the slices together |
| `src/scene`, `place.html` | The place, and everybody at work in it |
| `src/scene/watch.ts`, `scene.html` | The film: the place above, Giraflow below as its control |

It is a trial, not a template. For example, a burger can be finished without a patty, because the model does not say anything about it.

```bash
npm install
npm test
npm run dev   # then open /scene.html
```
