# The Starter Kit

It shows any Giraflow model as a film of the software in use, from the first minute: the place with the people and their screens, or all screens at once, and the timeline of the model below as the control. As long as a slice is not built, its wireframe and its example values are played. Slice by slice, it becomes the real application, and you can watch it grow.

```bash
npm install
npm run dev     # the film, at http://localhost:5173. It is loaded again with every change, and goes on where it was
npm test        # the model against the real code: the timeline as far as it is built, and every scenario. The rest is "todo"
npm run check   # the types
```

## What Is Where

| | |
|---|---|
| `model.giraflow.json`, `model.giraflow/` | The model with its wireframes. The source of truth |
| `src/events.ts` | **Yours.** The events as types, and their keys |
| `src/slices/` | **Yours.** One file for each command and each view |
| `src/pages/`, `src/pages.css` | **Yours.** The page of each actor |
| `src/application.ts` | **Yours.** Names everything that is built. What is missing here is played from the model |
| `src/place.ts` | **Yours.** How the place looks, who works where, and what they do with their hands |
| `src/kit/`, `index.html`, `place.html`, `test/` | The kit. Do not change it, so that every film works the same way |

## A Slice

A command decides, and stores nothing itself. A view adds up events, and gives exactly the fields of the model. Look at the events that it needs, and at nothing else.

```ts
// src/slices/finish-burger.ts
import { Refused } from '../events';
import type { Command } from 'boundlessdb/browser';

export const finishBurger = (data: { order: string }): Command<KitchenEvent, State> => ({
  query: q => q.matchType('OrderPlaced', 'BurgerFinished'),   // or q.matchKeys({ order: data.order })
  init: () => ({ open: 0 }),                                  // what it has to know
  evolve: (state, { type, data }) => state,                   // the same after one more event
  decide: state => {
    if (state.open < 1) throw new Refused('The text of "fails" in the scenario');
    return [{ type: 'BurgerFinished', data: { order: data.order } }];
  },
});

// src/slices/grill-board.ts
export const grillBoard: View = { name: 'GrillBoard', init: () => ({ pattiesToGrill: 0 }), evolve: (state, { type, data }) => state };
```

Then name it in `src/application.ts`, with the name of the model: `commands = { FinishBurger: finishBurger }`, `views = { GrillBoard: grillBoard }`.

## A Page

A function that gets the views of this actor by their names, and returns HTML. It looks like the wireframe, only finished.

```ts
export const grillPage: Page = ({ GrillBoard }) => `
  <h2>Grill</h2>
  <p class="number">${GrillBoard.pattiesToGrill}</p>
  <form data-command="GrillPatties">
    <label>Grilled <input type="number" name="count" value="${GrillBoard.pattiesToGrill}"></label>
    <button>Grilled</button>
  </form>`;
```

- A command is sent with `<form data-command="…">`. The names of its fields are the names in the command. A number comes from `type="number"`, or from a hidden field with `data-number`
- In a list, every entry has its own form, with its key in a hidden field: `<input type="hidden" name="order" value="A">`. So the right button gets pressed
- The page is as wide as the device of the wireframe (390, 768 or 1280 pixels). Headings, buttons and fields have a look already. `src/pages.css` is for more
- In `application.ts`: `pages = { Grill: grillPage }`. If an actor has several, one for each command or view: `{ 'Guest/PlaceOrder': …, 'Guest/OrderStatus': … }`

## The Place

Without `src/place.ts`, everybody has a desk in a plain room, whoever has a phone sits at a table, and a system is a cabinet on the wall. That is enough to begin. Then make it the real place:

```ts
export default definePlace({
  width: 8, depth: 6.3, colors: { floor: '#c9c2b6', wall: '#e8eef2' },
  furnish(scene) { scene.add(box(2, 0.9, 0.7, '#8f5a3a', [0, 0, -1])); },
  actors: {
    Grill: {
      look: { shirt: '#ffffff', hat: 'toque', apron: '#b5402a' },
      home: [-2.9, -1.8],                                        // x, z
      screen: { at: [-1.9, 1.87, -2.9], from: [-2.7, -2.46] },   // the middle of the screen, and where they stand to use it
      waits: see => see.GrillBoard.pattiesToGrill ? 'Has patties to grill' : 'Waits for orders',
      work: { async GrillPatties(me, { count }) { me.does('Grills'); await me.go([-2.9, -1.8]); await me.face(0); /* … */ } },
    },
  },
  happens: { PattiesGrilled: (data, { Grill }) => Grill.do(async me => { /* brings them to the assembly */ }) },
});
```

- Metres. `x` goes to the right, `z` towards whoever looks, and the back wall is at `z = -3.4`. 0 is the angle to the front, `Math.PI` the one to the back wall
- `work` is what somebody does with their hands **before** they press the button, `happens` what can be seen **after** it has happened. The story does not wait for `happens`, but the next step of the same actor does
- `me`: `go(...spots)`, `face(angle)`, `take(thing)`, `put(thing, to, [x, y, z])`, `handle(thing, seconds)`, `does('…')`, `waits('…')`, `person`
- Things: `box`, `disc`, `ball`, `turned`, `sign`, or anything else from three.js. They stand on the point where you put them. A group for everything that lies on a table makes `put` easy
- Every time has to go through `wait`, `until`, `animate` or `tween` of the kit, never through `setTimeout`. Otherwise it is lost when somebody jumps to another step
- An actor belongs to the model. The place only says how they look and what they do

A whole place to read: [the kitchen](https://github.com/SBortz/giraflow/tree/main/trials/kitchen/src/place.ts).

## When Is It Good?

Play it once from the beginning to the end, follow every actor, jump forwards and backwards, and take screenshots, large and as on a phone:

- Nobody stands in a table, in a wall or in somebody else, and everybody can reach what they use
- The screens on the walls can be read, and nobody stands in front of them
- What they work on is there as a thing, and goes from one to the next
- Nothing red appears at the top: that is where the application and the model do not say the same
- The line at the bottom says in plain words what somebody does or waits for
