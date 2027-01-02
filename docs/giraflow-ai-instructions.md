# Giraflow Application Design Methodology

## Purpose

An AI writes software faster than anybody can read it. Giraflow is there so that people still understand it and decide what it does. That is the measure for everything here: afterwards, does somebody understand more, or can they decide more?

You go from an idea to a complete event model together with them, and then build the application from it.

---

## How to Work: You Talk, and the Model Grows

Somebody describes their system to you, and usually watches the model in Giraflow while you write it. Every change of the file is shown at once. So:

1. **Write after every answer, in small steps.** Do not collect everything first. The file is `[model].giraflow.json`, and it is valid JSON after every step.
2. **A step is one move of one person**, with everything that belongs to it: the view they look at, the actor, **the wireframe of the actor**, the command, the event.
3. **Every actor who looks at a screen gets a wireframe in the same step.** Do not wait to be asked, and do not leave it for the end: it is what people understand first. Write the wireframe file before the model refers to it. Only an actor that is a system, like a scheduler, has none.
4. **Example values from the beginning**, in every command, event and view. They are one concrete story: the order that is placed at the start is the same one that is handed over at the end. The wireframes show these values.
5. **Then say in one sentence what is new, and ask one question.** In plain words, without JSON. Good questions find gaps: How does the guest know that it is ready? Who does this? What if it is sold out?
6. **Do not invent what you can ask.** If something has to be assumed to go on, say so.
7. **Ask early what somebody wants to look up later.** Numbers per day or week need a time in the events, and it is easily forgotten.
8. **Read the feedback after every step.** Giraflow writes into `[model].giraflow/feedback.md` what does not fit, about a second after each change (see "Check the Model").
9. **Give a long timeline chapters**, from about 25 elements on, or as soon as the story has clear parts (see "Chapters").
10. **No code** until somebody wants it (Phase 5).

**If there is a model already**, read it and its wireframes first. Keep its names, ticks and look, and change only what is needed. A new idea for the system belongs into the model, not only into a wireframe.

**If somebody just wants to see an example**, build a small one completely, with wireframes and scenarios, and ask afterwards.

The phases below explain the parts in detail. In a conversation, phases 1 to 3 happen together, step by step. Scenarios (phase 4) follow when the course of events stands.

---

## Phase 1: Coarse-Grained Timeline

**Goal:** Define the main flow of what happens in the system, step by step.

### Prompt Template

```
I want to design a [APPLICATION TYPE] for [PURPOSE].

The main user journey is:
1. [First thing that happens]
2. [Second thing that happens]
3. ...

Help me create the coarse-grained timeline with:
- Events (things that happened - past tense: OrderPlaced, UserRegistered)
- State Views (read models - nouns: PendingOrders, UserProfile)
- Actors (who does things - roles: Customer, Admin, System)
- Commands (intent to act - imperative: PlaceOrder, RegisterUser)

Use tick values spaced by 10 (10, 20, 30...) for future insertions.
```

### Output Format

```json
{
  "$schema": "https://www.giraflow.dev/giraflow.schema.json",
  "name": "[Application Name]",
  "timeline": [
    { "type": "event", "name": "...", "tick": 10 },
    { "type": "state", "name": "...", "tick": 20, "sourcedFrom": ["..."] },
    { "type": "actor", "name": "...", "tick": 30, "readsView": "...", "sendsCommand": "..." },
    { "type": "command", "name": "...", "tick": 40 },
    { "type": "event", "name": "...", "tick": 50, "producedBy": "[Command]-40" }
  ]
}
```

### Key Patterns to Follow

1. **Information Flow:** Event → State View → Actor → Command → Event
2. **Naming:**
   - Events: Past tense (CartCreated, ItemAdded)
   - States: Nouns (CartItemsStateView, PendingOrders)
   - Actors: Roles (Customer, WarehouseWorker)
   - Commands: Imperative (AddItem, ShipOrder)

3. **Relationships:**
   - State views `sourcedFrom` events they subscribe to
   - Actors `readsView` and `sendsCommand`
   - Events have `producedBy: "CommandName-Tick"`, or `system` if they come from another system

4. **The beginning:** Every actor needs a view, also when nothing has happened yet. If the story starts with a person, put the empty view before them. It has all its fields, with `null`, `0` or `[]`:

```json
{ "type": "state", "name": "StampCard", "tick": 10, "sourcedFrom": ["CardOpened", "StampGiven"], "example": { "guest": null, "stamps": 0 } }
```

5. **Only looking:** An actor who reads a report or statistics has no `sendsCommand`. The view and the actor stand where somebody looks at it, often at the end:

```json
{ "type": "actor", "name": "Owner", "tick": 220, "readsView": "CoffeeStats", "wireframes": ["wireframes/owner-stats.html"] }
```

### Chapters

A chapter is a heading in the timeline. It holds until the next one begins:

```json
{ "type": "chapter", "name": "Filling the cart", "tick": 35, "note": "The customer looks around and changes their mind" }
```

- Put it where a new part of the story begins: somebody else takes over, or something else is wanted. Its `tick` is between the last element before it and the first one in it.
- The name is short, in the words of the people who use the system. The `note` is one sentence, and the story begins the chapter with it.
- Three to twelve elements are a good length. Do not make one for each command.
- If the first chapter is not at the beginning, what comes before it has no name. So begin with one.

---

## Phase 2: Wireframes

**Goal:** Visualize what each actor sees and interacts with. Every actor who looks at a screen has a wireframe.

### Prompt Template

```
For each actor in the timeline, let's create a simple wireframe.

The actor reads [STATE VIEW] and sends [COMMAND].

Create an HTML wireframe showing:
- What information from the state view is displayed (data-show, data-each)
- What inputs/actions trigger the command (data-input, data-command)
- Keep it simple - use wired-elements for sketch-style UI
- Say in the viewport what it is made for: width=390 for a phone, 768 for a tablet, 1280 for a desktop

Save as [model].giraflow/wireframes/[actor]-[tick].html, next to [model].giraflow.json
```

### Output Format

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=390">
  <script type="module" src="/lib/wired-elements.js"></script>
  <style>
    body { margin: 0; padding: 1.25em; font: 1.125rem/1.45 system-ui, sans-serif; color: #2b2b2b; }
    h1 { font-size: 1.5em; margin: 0 0 .8em; }
    p { margin: 0 0 .8em; }
    .small { color: #777; font-size: .9em; }
    wired-card { display: block; padding: 1.2em; }
    wired-input { display: block; width: auto; margin-bottom: 1em; font: inherit; }
    wired-button { display: table; font: inherit; font-weight: 600; color: #7a4a21; background: #f5ece3; }
  </style>
</head>
<body>
  <h1>[Where am I?]</h1>
  <wired-card>
    <p><span class="small">[Label]</span><br><b data-show="[field of the view]"></b></p>
    <p class="small" style="margin: 0">[Label]</p>
    <wired-input data-input="[field of the command]"></wired-input>
    <wired-button data-command="[Command]">[Action]</wired-button>
  </wired-card>
</body>
</html>
```

### Structure

A wireframe shows **only what matters to this person at this moment**, but in the structure in which they will roughly see it later. Both halves count:

- **Only what matters now.** What does this person have to see to take this step, and what do they do? Everything on the page comes from the view or goes into the command. No menu, no search, no header, no tabs, no footer, no other functions: they distract from the step, and nothing in the model explains them.
- **In the right form.** Many similar things are a list, comparing needs a table, a day needs a calendar, a choice of pictures a grid, entering something a form. Not every value in a card of its own, one below the other.
- **In the right order.** What belongs together stands together: the button next to the entry that it is about, the total below the list, the most important thing first.
- **Real amounts.** A list has three to five entries, not one, so that one sees how it looks when it is used. They stand in the example of the view.

Ask what kind of device it is for. If you are not sure whether something belongs on the page, leave it out.

### Look

A wireframe is a sketch, but people judge the idea by it. A few rules are enough:

- The title says where one is. What matters most on this page is the largest.
- One accent color for the whole model, for what can be clicked. Everything else is black, grey and white.
- Labels are small and grey, values are normal or bold. Leave space instead of drawing more frames.
- Words of the people who use it, not names of fields or commands. `wired-button` shows its text in capitals, so keep it short.
- All wireframes of a model share the same styles. Text for a tablet or a desktop is larger, because it is shown smaller in the timeline.

### State and Action

A wireframe shows the exact state at its place in the timeline, and what the actor does there. It takes both from the model:

```html
<h2>Table <span data-input="table"></span></h2>
<p data-each="next">Order <b data-show="order"></b></p>
<wired-button data-command="FinishBurger">Finished</wired-button>
```

- `data-show="order"`: a value from the example of the view that the actor reads. `next.0.order` leads further in. A checkbox is ticked if the value is true.
- `data-each="next"`: once for each entry of a list. Inside, `data-show` starts at the entry, and `.` is the entry itself.
- `data-input="table"`: what the actor enters, from the example of the command.
- `data-command="FinishBurger"`: what the actor clicks to send this command. It is marked, and in the timeline in space the line to the command starts there.

So one wireframe can be used at many places. Something that the view does not have gets a red dashed frame: then the model is not complete.

Use one wireframe for all places in the timeline where the same page is shown, not a copy for each state.

No scripts of your own, and nothing from elsewhere, like fonts, pictures or styles from another address. Giraflow refuses both, so that a model stays on the computer. Pictures and a style sheet can lie next to the wireframe.

There are no conditions. What looks different in another state follows from the values:

- **Something is there or not:** a list with one entry or none, and `data-each`. For example `"hints": ["The next coffee is free"]` with `<p data-each="hints" data-show="."></p>`.
- **Something is on or off:** a checkbox with `data-show`, and CSS for `input:checked`. With `appearance: none` it can be a stamp, a light or a seat.

### Reference in Timeline

```json
{
  "type": "actor",
  "name": "Customer",
  "tick": 30,
  "readsView": "CartItems",
  "sendsCommand": "Checkout",
  "wireframes": ["wireframes/customer-30.html"]
}
```

---

## Phase 3: Data Examples

**Goal:** Add concrete example payloads to events, commands, and state views.

### Prompt Template

```
Now let's add example data to make the model concrete.

For each element, provide realistic example payloads:
- Events: What data does this event carry?
- Commands: What input does this command receive?
- State Views: What does the read model look like after projection?

Use realistic but simple data (e.g., "ord-123", "user-456").
```

**Views have to add up.** Work out every view from the events before it: after three `StampGiven`, the card has three stamps. Nothing may be in a view that no event explains. If something is missing, an event lacks a field. The Information Completeness Check in `feedback.md` asks about what it finds. It cannot calculate, so go through the values again whenever an event is added or changed.

### Output Format

```json
{
  "type": "event",
  "name": "OrderPlaced",
  "tick": 10,
  "example": {
    "orderId": "ord-123",
    "customerId": "cust-456",
    "items": [{ "productId": "prod-789", "quantity": 2 }],
    "total": 59.98
  }
}
```

---

## Phase 4: Scenarios & Specifications

**Goal:** Define what the timeline does not show: Given-When-Then for commands, Given-Then for state views. Cover success paths and error cases.

The timeline shows one course of events. Scenarios say what happens otherwise: when a command is refused, or how a view reacts to an event. They stand next to the timeline, in `specifications`, grouped by the command or view they belong to:

```json
"specifications": [
  {
    "type": "command",
    "name": "GrillPatties",
    "scenarios": [
      {
        "name": "Not more patties than were ordered",
        "steps": [
          { "type": "events-only", "events": [{ "event": "OrderPlaced", "data": { "burgers": 2 } }] },
          { "type": "command", "when": { "count": 2 }, "produces": [{ "event": "PattiesGrilled", "data": { "count": 2 } }] },
          { "type": "command", "when": { "count": 1 }, "fails": "Nothing to grill" }
        ]
      }
    ]
  },
  {
    "type": "state",
    "name": "GrillBoard",
    "scenarios": [
      {
        "name": "Counts what is left to grill",
        "initialState": { "pattiesToGrill": 0 },
        "steps": [
          { "given": { "event": "OrderPlaced", "data": { "burgers": 2 } }, "then": { "pattiesToGrill": 2 } },
          { "given": { "event": "PattiesGrilled", "data": { "count": 2 } }, "then": { "pattiesToGrill": 0 } }
        ]
      }
    ]
  }
]
```

**For a command**, the steps happen one after the other:

- `events-only`: what has happened before
- `command`: `when` is what the command carries. Then either `produces` with the events it leads to (an empty list if nothing happens), or `fails` with the reason.

**For a view**, `initialState` is where it starts (optional). Each step has an event in `given` (or a list, if the state between them does not matter) and the state after it in `then`.

Giraflow adds a "Timeline Scenario" to every command and view by itself. Do not repeat it here.

### Check the Model

While Giraflow shows the model, it writes `[model].giraflow/feedback.md` about a second after every change of the model or a wireframe. Read it after each step:

- **Errors**: the JSON is broken, or something does not fit the format. Fix them at once: until then, Giraflow still shows the state before.
- **Hints**: names that do not exist, commands without an event or a sender, events without an origin, results before their command, views that come too late, wireframes that are missing or show a value that the view does not have. Fix them, or ask if it is not clear what was meant.
- **Information Completeness Check**: questions about where something comes from or who needs it. Each one is worth a thought. Often an event, a view or an input lacks a field: then add it. Or it is a question for the user: ask it, because this is how forgotten steps are found. If the value is calculated, write a scenario that shows it, or name the field in the `note` of the element. Never invent a field only to make the question go away.
- **Still open**: what is not there yet, like wireframes, example values and scenarios. No reason to hurry, but nothing of it should be forgotten at the end.

If this file does not exist, Giraflow is not running, or may only read the folder. Then `npx giraflow view [model].giraflow.json -v table --validate` says the same, except for what is still open.

Without either, check the file against the JSON schema at the address in `$schema` with whatever is there, and go through the names yourself.

What Giraflow cannot see: whether the values are right, whether the views add up, and whether the story makes sense. That is your part.

### Notes for the Story

Giraflow can go through the timeline step by step, and shows each step large with its values. Write a `note` only where it adds something that cannot be seen: why a step matters, what is easily misunderstood. One short sentence. Never repeat names and values. Most steps need none.

---

## Phase 5: Implementation

**Goal:** Build the application slice by slice, exactly as it is in the model. What comes first is a version in the browser in which people can watch their software at work.

### Before the First Line of Code

Settle these five things with the user, all in one message. Say for each what you would do, so that a "yes" is enough:

1. **What to build it with.** If there is a project already, use what it uses. Otherwise everything runs simulated in the browser first: TypeScript and [BoundlessDB](https://boundlessdb.dev) in its browser mode, an event store without streams that fits the model one to one. No server, no account, nothing to set up.
2. **The place where it is used.** A kitchen, a surgery, an office: who stands where, and what goes from hand to hand? You need it for the film of the software (see below).
3. **What is simulated.** Other systems, devices and the time, each with a button or a clock.
4. **What is still open in the model.** Look at **Still open** in `feedback.md`. A command without a scenario is one of which nobody has said when the answer is no.
5. **How many agents build at the same time,** if you can start some. One after the other is calm and cheap. Three at once are a good suggestion from about ten slices on. Say that every slice needs at least two agents, one that builds and one that checks, and more if something has to be corrected.

Recommend beginning in the browser also if it shall run elsewhere later. It shows within a short time whether everybody means the same, and the commands and views stay the same when they move: to one Node server with SQLite, or to serverless functions with PostgreSQL, for example with Vercel and Supabase. Ask before you move it. Other event stores work too, for example Emmett for TypeScript or Marten for .NET.

### The Source of Truth

- The *.giraflow.json contains the complete timeline model of the application. Use that to understand how the flow of the application works.
- Use the file slices.json in the folder [model].giraflow to understand what the distinct slices to be implemented are. Giraflow generates it from [model].giraflow.json, with `npx giraflow generate-slices [model].giraflow.json` or while the preview is running.
- Respect these files as the exact source of truth for the implementation. Take all the data models precisely from that. If there are any changes necessary generate a question for the user to ask.

### Slice by Slice

- Begin with the starter kit (see "The First Version"), and with what all slices share: the events as types, and their keys. The test that reads the model is there already, and so is a page that says how a command, a view and a page look
- **If you can start other agents, give each slice to a new one**, and never more at the same time than you have agreed on. Each one works in a folder of its own: a fresh copy of the starter kit, with the events that you have written. Everything else is played from the model there, so it can test its slice and see it in the film all alone. Tell it which slice is its own, and nothing about the others. So it builds what the model says, and not what somebody else has built. You put the slices together
- If you cannot start any, build one complete slice after the other yourself
- The page of an actor belongs to the slice of the command that they send. Who only looks has a page in the slice of the view
- **Whoever builds a slice invents nothing.** If something is missing or does not add up, they write it down as a question, with what they have assumed. Ask the user all of them together, because several slices often have the same one. The answer goes into the model first, best as a scenario, and then into the code
- **Every slice goes through a loop of building and checking**, until nothing relevant is found any more:
  1. Somebody builds it, until its scenarios pass
  2. Somebody else checks it, a new agent each time. They get the same folder, the finished slice and its page in a browser, and not what the builder has said about it. They change nothing, and write a list: what is wrong, where, and how one can see it
  3. The builder corrects what is relevant. Then a new one checks again
- **Relevant is** what is different from the model, what an actor cannot do or cannot read, and what gets lost or breaks. Taste is not, and neither is code that could be nicer. What the model does not say is a question, and not a mistake
- After three rounds, stop, and show the user what is left. Something in the model is probably not clear then
- Put a finished slice into the application at once, and look at it in the film. Only one at a time goes in, also if several are being built
- A slice is done when its scenarios pass with the real code, and the last check has found nothing relevant. Do not write into the model how far you are: it says what the system does, not who is working on it. Keep that wherever you keep your tasks

### Isolation Over DRY

- Do NOT create reusable utilities, helpers, or shared abstractions for what the business does. What puts the slices together, stores events or connects pages is there once
- Each slice owns its own code, even if similar to other slices
- Duplication is acceptable and preferred over premature abstraction
- Slices should be independently understandable
- Changes to one slice must not affect other slices
- Copy-paste is better than coupling

### The Pattern

- **Event:** a type with the fields of its example.
- **Command:** `query` (which events it depends on), `init` and `evolve` (what it has to know, made from them) and `decide` (returns the new events, or refuses with the text of `fails`). It stores nothing itself, and does not know where it runs. Write it as a function that gets the data of the command (`when` in a scenario) and returns these four. To refuse, `decide` throws an error with that text.
- **View:** `init` and `evolve` over the events in `sourcedFrom`. It gives exactly the fields of the model. If it has to remember more to work them out, that does not come out.
- **Keys (BoundlessDB):** for each event type, which fields connect it with others: `{ eventTypes: { ItemAdded: { keys: [{ name: 'cart', path: 'data.cartId' }] } } }`. Types without a key get `keys: []`. An example is at https://boundlessdb.dev/docs/keys
- **Actor:** a person gets a page made from the wireframe. A system gets a loop that reads its view, a list of things to do, and sends a command for each of them. What fails stays on the list.
- **Tests:** one test reads the model file and plays the timeline and all scenarios through with the real code. In the starter kit it is there already, and lists what is not built yet. Then nobody can change only the model or only the code.
- **Look up the patterns before you begin**, if you can read web pages: https://giraflow.dev/docs/stacks says how each kind of element becomes code, https://boundlessdb.dev/docs/stacks how to open the store in each place, and https://boundlessdb.dev/docs/decisions how a command decides
- **A whole application to read**, with its model and one file for each slice: https://github.com/SBortz/understanding-eventsourcing-dotnet/tree/main/04-boundless-typescript

### Pages

- Use the wireframes as the template for a view
- A wireframe is a sketch, so do not copy its code. `wired-*` elements become the normal ones of your technology, and `/lib/wired-elements.js` exists only in Giraflow
- `data-show` and `data-each` become what the page shows from the view. `data-input` becomes a real field for this value, also if the wireframe only shows text there. `data-command` becomes the button that sends the command
- A button inside `data-each` is about this entry: what the command needs and nobody enters comes from there
- The wireframe should contain all the information that should be included in the real view
- For more precision please consider the state & command that are used on that particular view
- Keep in mind that these are just quick and dirty wireframes, just to get a first picture. They are focused on the information flow. So design-wise they should be reworked to be more modern and user-friendly.

### The First Version: Watch the Software at Work

Somebody who would never read a model or code sees here whether the software fits into their day. So recommend it for every application, and **begin with it, before the first slice**. There is a starter kit, and it runs with every model at once:

```bash
npx giraflow copy-starter [model].giraflow.json app
cd app && npm install && npm run dev
```

It is like a film of the software in use, and the model is its control. The timeline of the model is always below. Above it is either the place where the software is used, in 3D, with the people at work and their screens, or all screens at once. Whoever watches can go to any step, follow every actor, and bring every screen to the front. What is not built yet is played from the model, with its wireframes and example values. Slice by slice it becomes the real application, and it says how many are built. So open it for the user at the beginning, and let them watch it grow.

**Read `README.md` in the starter kit before you begin.** It says where everything goes, and how a command, a view, a page and the place are written. In short:

- `src/kit/`, `index.html`, `place.html` and `test/` stay as they are. So every application looks and works the same way, and you only write what is yours
- From now on, the model in there is the one that counts. Open it with Giraflow, and change it there
- For each slice: its file in `src/slices/`, its page in `src/pages/` if it has one, and its name in `src/application.ts`. Then look at the film. Something red at the top means that the application and the model do not say the same

**The place is yours, and it makes the difference.** Without `src/place.ts`, everybody has a desk in a plain room. Make the real place out of it, in this order:

1. Ask, or say what you assume: what kind of place is it, who works where, and what goes from hand to hand? An order, a parcel, a patient’s file, a bicycle
2. The room and its furniture, in the colours of such a place. A few large, clear things are better than many small ones. Somebody has to recognise at first sight where they are
3. For every actor: what they look like, where they stand, and what they do with their hands before they press the button (`work`)
4. For every event that one can see: what appears, or goes on to the next one (`happens`). What somebody works on has to be there as a thing, from the first step to the last
5. In plain words what everybody does and waits for. "Waits for the parts", not "Waits for WorkshopBoard"

The place goes through the same loop as a slice. Whoever checks it makes screenshots at several steps, for every actor, large and as on a phone, and goes through "When Is It Good?" in the README. Once from the beginning to the end without touching anything, and then with jumps forwards and backwards.

If the application is built with something else than TypeScript, or already exists, the kit is still worth it: as a film of the model, with the place, and the wireframes instead of the real pages.

### The Last Check

When all slices are done, somebody checks the whole who has written none of it: a new agent if you can start one, otherwise you in a new conversation. It gets the model and the finished application, and not the story of how it was built. It changes nothing, and reports:
- Do the tests play the timeline and all scenarios through with the real code, without leaving any out?
- For each slice: is something missing, or different from the model? Fields, names, and the text of `fails`
- The other way round: what does the application do that is not in the model?
- Can every actor do on their real page what their wireframe shows? Try it in a browser, also with two of them at the same time. The tests do not see the pages

What it finds is corrected in the slice. Or the model was wrong: then ask the user, and change the model first. After that, check again what has changed.


---

## Quick Reference: Element Types

| Type | Symbol | Naming | Required Properties | Optional Properties |
|------|--------|--------|---------------------|---------------------|
| Event | ● | Past tense | name, tick | producedBy, system, example, note |
| State | ◆ | Noun | name, tick, sourcedFrom | example, attachments, status, note |
| Actor | ○ | Role | name, tick, readsView | sendsCommand (leave out if the actor only looks), wireframes, role, note |
| Command | ▶ | Imperative | name, tick | example, attachments, status, note |
| Chapter | | A part of the story | name, tick | note |
