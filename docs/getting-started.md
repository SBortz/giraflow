# Getting Started

Look at an example first, or begin with your own system. Both work without installing anything.

## Look at an Example

Open [giraflow.dev/app](https://giraflow.dev/app). It shows a small kitchen: a guest orders a burger, the grill, the assembly and the counter do their part. Press **Story**, and it goes through the model step by step.

![The timeline in space, with the screens of the guest and the grill](images/web-space.png)

## Your Own System, in the Browser

This needs Chrome or Edge on a computer, because only they let a page watch a folder.

1. Open [giraflow.dev/app#start](https://giraflow.dev/app#start) and choose a folder. A new one is fine.
2. Copy the sentence that you find there, and give it to your AI in the same folder.
3. Talk. Every change of the model appears at once.

![The dialog: choose a folder, say this to your AI, watch](images/web-start.png)

Giraflow reads and writes the files itself, in the browser. [Nothing leaves your computer](privacy.md).

You can also begin by hand: **+ New** creates a model, and you change it in the **JSON** view.

## Installed

The installed version works with every browser and also has [commands for the terminal](terminal.md). It needs [Node.js](https://nodejs.org).

```bash
npm install -g giraflow
giraflow copy-example kitchen
giraflow kitchen.giraflow.json
```

The browser opens at `http://localhost:4321`. Without a file, `giraflow` takes the model in the current folder, or asks if there are several.

For your own system:

```bash
giraflow copy-ai-instructions
giraflow
```

Then say to your AI, in the same folder:

> Read giraflow-ai-instructions.md. Then let us talk about my system, and write the model step by step, with a wireframe for every actor.

## What Is in the Folder

| | |
|---|---|
| `shop.giraflow.json` | The model. This is the file that matters |
| `shop.giraflow/wireframes/` | What the actors see, as HTML files or pictures |
| `shop.giraflow/feedback.md` | What does not fit or is still missing. Giraflow writes it, [your AI reads it](checks.md) |
| `shop.giraflow/slices.json` | The model, cut into parts for [the implementation](to-code.md). Giraflow writes it |

With Git, check in the model and the wireframes. The other two are written again after every change, so you can ignore them.

## Examples

`giraflow copy-example` copies one of them into the current folder:

- `kitchen`: a burger from the order to the counter in four chapters, the smallest one with everything in it
- `shopping`: a shopping cart with inventory and archiving
- `simple-todo-app`: a small todo application
- `habit-tracker`, `coloring-wishlist`: small apps with wireframes
- `empty-template`: to begin with

## Next

- [Working with your AI](with-your-ai.md)
- [Event Modeling in ten minutes](event-modeling.md), if the four kinds of cards are new to you
