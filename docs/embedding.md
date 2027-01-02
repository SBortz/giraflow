# In Your Own Page

Put a model into your documentation, your blog or your wiki. Whoever reads the page can walk through your software, without installing or opening anything.

```html
<iframe
  src="https://giraflow.dev/embed?model=https://example.com/shop.giraflow.json"
  title="How the shop works"
  width="100%" height="560" style="border: 0"
  loading="lazy"></iframe>
```

It shows the timeline and the story. A click on a card opens its details. The wheel still scrolls your page, and so does a finger that moves up or down. To the side, both move along the timeline. To zoom, hold Ctrl or use two fingers.

## Where the File Is

Anywhere on the web with `https`. The wireframes are beside it, in the same places as on your disk:

```
shop.giraflow.json
shop.giraflow/wireframes/catalog.html
```

The server has to allow other pages to read the files, with the header `Access-Control-Allow-Origin: *`. GitHub does that by itself. So a model in a public repository needs nothing else:

```
https://raw.githubusercontent.com/you/shop/main/shop.giraflow.json
```

Then the page always shows what is in the repository.

## Begin Somewhere Else

Add a tick to the address, and the timeline opens there:

```
https://giraflow.dev/embed?model=https://example.com/shop.giraflow.json#timeline/tick-50
```

## On a Dark Page

With `&theme=dark` before the `#`, the timeline is dark:

```
https://giraflow.dev/embed?model=https://example.com/shop.giraflow.json&theme=dark
```

## Your Page Tells the Story

With `steered` in the address, the timeline becomes the control of something that you show yourself: a film, a 3D scene, a demo of the real software. It shows the chapters and all steps as a bar, and below it the timeline. Your page says which step it is now. Whoever clicks a step, a chapter or a card wants to go there, and your page hears about it.

```html
<iframe id="timeline" src="https://giraflow.dev/embed?steered&model=https://example.com/shop.giraflow.json" height="280"></iframe>
<script>
  const timeline = document.querySelector('#timeline').contentWindow;
  const say = message => timeline.postMessage(message, '*');

  addEventListener('message', ({ data, source }) => {
    if (source !== timeline) return;
    if (data.giraflow === 'ready') say({ giraflow: 'at', tick: 10, isPlaying: true });
    if (data.giraflow === 'go') showStep(data.tick, data.name);
    if (data.giraflow === 'play' || data.giraflow === 'pause') setPlaying(data.giraflow === 'play');
  });
</script>
```

| From your page | |
|---|---|
| `{ giraflow: 'at', tick, name, isPlaying }` | Where the story is. `name` is only needed if several elements have the same tick |
| `{ giraflow: 'show', model, wireframes }` | The model itself, if it has no address. Leave out `model=` then. It stays in the browser of your reader |

Say where you are whenever your page comes to the next step, also after somebody has chosen one.

## What Others Can See

Everything that is in the file. It is public as soon as it is on the web, also without the embedding. The page reads it in the browser of your reader and sends nothing anywhere.
