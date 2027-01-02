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

## What Others Can See

Everything that is in the file. It is public as soon as it is on the web, also without the embedding. The page reads it in the browser of your reader and sends nothing anywhere.
