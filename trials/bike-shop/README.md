# The Trial Bike Shop

What another AI, from another company, made out of a model that it had never seen: [a bike repair shop](model.giraflow.json) with three actors, four commands and three views. It had the instructions, [the starter kit](../../starter) and nothing else, and was done after eight and a half minutes. Nobody helped, and nobody has corrected anything since. [See it run](https://giraflow.dev/landing/trial-bike-shop/index.html).

| | |
|---|---|
| `src/slices`, `src/pages`, `src/application.ts` | The application |
| `src/place.ts` | The workshop, with the bicycle that goes from the counter to the stand and to the pickup |
| `QUESTIONS.md` | What the model does not say, and what it assumed |
| `shop.html`, `src/shop.ts` | Its own idea: all three stations to try out, without the film |
| `src/kit`, `index.html`, `place.html`, `test` | The kit, as it comes |

`src/kit` and `test/model.test.ts` are a little newer than the ones it had.

```bash
npm install
npm test
npm run dev   # and /shop.html
```
