# The Trial Kitchen

What came out when one agent built each slice of [the small kitchen](../../example-giraflows/kitchen.giraflow.json), without seeing the code of the others. The story behind it is in [Building it with your AI](../../docs/building.md). [See it run](https://giraflow.dev/landing/trial-kitchen/index.html).

It stands on [the starter kit](../../starter), so it also shows what belongs to the kit and what does not:

| | |
|---|---|
| `src/slices`, `src/pages` | Built by seven agents, one slice each. Only the path of an import is different |
| `questions` | What they asked, and what they assumed. Nobody has answered them yet |
| `src/application.ts` | Names everything that is built |
| `src/place.ts`, `src/things.ts` | The restaurant: how it looks, and what everybody does with their hands. A good place to look something up for your own |
| `src/kit`, `index.html`, `place.html`, `test` | The kit, as it comes |

It is a trial, not a template. For example, a burger can be finished without a patty, because the model does not say anything about it.

```bash
npm install
npm test
npm run dev
```
