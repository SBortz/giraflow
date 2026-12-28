<img src="docs/images/Gira.png" alt="Giraflow" width="300">

<img src="giraflow/public/landing/images/art-band.webp" alt="One picture in two halves: patches like the coat of a giraffe, and shapes that lie freely around several dots" width="100%">

# Giraflow


**Talk about your system. Watch it take shape.** You describe it, your AI writes the model, and Giraflow shows every change the moment it happens.

The model is a human-readable JSON file that describes the system with [Event Modeling](https://eventmodeling.org/). It lives next to your code, and you can also write it by hand.

**[giraflow.dev](https://giraflow.dev)** · **[Watch the film, 1:46](https://youtu.be/Wvn32YlNhZ4)** · **[Open it in the browser](https://giraflow.dev/app)** · `npm install -g giraflow`

Design it with Giraflow, build it with [BoundlessDB](https://boundlessdb.dev), the sister project: an event store for TypeScript without streams.

![The timeline in space, with the screens of the guest and the grill](docs/images/web-space.png)

---

## Talk to your AI

**In the browser**, without installing anything: open [giraflow.dev/app](https://giraflow.dev/app#start), choose a folder, and copy the sentence for your AI. Every change of the files in the folder is shown at once. Nothing leaves your computer: the page reads the files itself, and is not even allowed to connect to anywhere else. This needs Chrome or Edge on a computer.

**Installed**, for every browser:

```bash
npm install -g giraflow
giraflow copy-ai-instructions
giraflow
```

Then say to the AI that you use anyway, in the same folder:

> Read giraflow-ai-instructions.md. Then let us talk about my system, and write the model step by step, with a wireframe for every actor.

It only has to be able to edit a file. In the browser, what is new or changed lights up, and the timeline goes there. You see at once whether you were understood, and say what is wrong. What does not fit together, Giraflow writes into `model.giraflow/feedback.md` after every change, for example a command that nobody sends or a wireframe with a value that the view does not have. So your AI knows it too, without seeing the browser.

When it is done, "Story" goes through it step by step, also for people who have never read a line of code:

![A step of the story: the view of the grill leads to its screen](docs/images/web-story.png)

---

## 1. Why

Modeling information flows is a powerful methodology for designing software systems. But where do you store the model? 

**The Problem:**
- Proprietary tools lock your designs into their platforms
- Visual-only formats can't be version controlled meaningfully

**The Solution:**
A simple, human-readable JSON format that:
-  Can be checked into Git alongside your code
-  Is easy to read and manually edit
-  Follows the natural flow of Information Flow (Timeline → Events → Views → Commands)
-  Supports tooling while remaining tool-agnostic

---

## 2. Philosophy

- **Information Flow is a continuous process.**  
  The format must allow incomplete systems to be saved. Since the methodology helps to develop the system design, the format itself should allow work-in-progress models that might be invalid in the beginning.

- **Validation belongs in tools, not the format.**  
  The file specification stays simple. Applications derive insights and validates.

- **No Slices in the file.**  
  Slices are implementation/project management concerns. They belong in a separate view, not the design file. They can also easily be derived from the model if necessary.

- **Human-readable above all.**  
  The file should be human readable and be able to correct manually with a text editor if necessary. Therefore this file format keeps a clean flow of what happens sequentially in the system.

---

## 3. Simple Example

A minimal information flow model showing the core flow: **Event → StateView → Actor → Command → Event**

```json
{
  "$schema": "https://www.giraflow.dev/giraflow.schema.json",
  "name": "Simple Order Flow",
  "description": "Minimal example showing the core cycle: Event → State → Actor → Command → Event",
  "version": "1.0.0",
  "timeline": [
    {
      "type": "event",
      "name": "OrderPlaced",
      "tick": 10,
      "example": { "orderId": "ord-123", "customerId": "cust-456", "amount": 99.99 }
    },
    {
      "type": "state",
      "name": "PendingOrders",
      "tick": 20,
      "sourcedFrom": ["OrderPlaced", "OrderShipped"],
      "example": {
        "orders": [{ "orderId": "ord-123", "status": "pending", "amount": 99.99 }]
      }
    },
    {
      "type": "actor",
      "name": "WarehouseWorker",
      "tick": 30,
      "readsView": "PendingOrders",
      "sendsCommand": "ShipOrder"
    },
    {
      "type": "command",
      "name": "ShipOrder",
      "tick": 40,
      "example": { "orderId": "ord-123", "trackingNumber": "DHL-789", "carrier": "DHL" }
    },
    {
      "type": "event",
      "name": "OrderShipped",
      "tick": 50,
      "producedBy": "ShipOrder-40",
      "example": { "orderId": "ord-123", "trackingNumber": "DHL-789", "shippedAt": "2024-01-15T14:30:00Z" }
    }
  ]
}
```

### Timeline Elements

| Type | Symbol | Naming | Description |
|------|--------|--------|-------------|
| `event` | ● | Past tense (`OrderShipped`) | Something that happened |
| `state` | ◆ | Noun (`PendingOrders`) | Read model built from events |
| `actor` | ○ | Role (`WarehouseWorker`) | Who reads views and sends commands |
| `command` | ▶ | Imperative (`ShipOrder`) | Intent to do something |

### The `tick` Property

The `tick` determines position on the timeline. Elements display in ascending order, wherever they stand in the file. Steps of 10 leave room for more.

### Scenarios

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

Giraflow adds a "Timeline Scenario" to every command and view by itself, made of the examples in the timeline.

### The Story

"Story" goes through the timeline step by step, from the beginning or from what is marked. Each step comes forward large, with what has led to it. The arrow keys turn the pages, and the space key lets it run.

A `note` says something that cannot be seen anyway, for example why a step matters:

```json
{ "type": "event", "name": "OrderPlaced", "tick": 30, "producedBy": "PlaceOrder-20", "note": "Nobody can undo this." }
```

### Wireframes

An actor can show what they see: `"wireframes": ["wireframes/customer-30.html"]`. The files are HTML or pictures. For `shop.giraflow.json`, this one is `shop.giraflow/wireframes/customer-30.html`.

What a wireframe is made for, it says itself: `<meta name="viewport" content="width=390">` for a phone, 768 for a tablet, 1280 for a desktop.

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

### Example Files

The folder `example-giraflows/` has models to look at. `giraflow copy-example` copies one of them:

- `kitchen`: a burger from the order to the counter, the smallest one with everything in it
- `shopping`: shopping cart with inventory and archiving
- `simple-todo-app`: a small todo application
- `habit-tracker`, `coloring-wishlist`: small apps with wireframes
- `empty-template`: to begin with

[The larger kitchen](https://github.com/SBortz/boundlessdb/tree/main/examples/kitchen) of BoundlessDB is a model with its implementation, and a test that keeps both the same.

---

## 4. Challenges

There are still some challenges to be solved. I will write more about them soon.

- **Duplicate definitions** - How to handle elements that appear multiple times with diverging details? The current approach is to simply keep duplication.

---

## 5. Giraflow Web

A lightweight dev server that watches `.giraflow.json` files and provides a live-updating browser preview.

### Features

- **Live** – Every change of the file is shown at once, and what is new lights up
- **Story** – Goes through the model step by step
- **Views** – Timeline (in space, vertical and horizontal), Slices & Scenarios, Info
- **Editor** – With hints: names that do not exist, commands without an event or a sender, events without an origin, results before their command
- **Wireframes** – What an actor sees, next to the timeline
- **Scenario Display** – Given-When-Then scenarios for Commands and State Views

### Quick Start

```bash
npm install -g giraflow
giraflow copy-example kitchen
giraflow kitchen.giraflow.json
```

The browser opens at `http://localhost:4321`. Without installing anything: [giraflow.dev/app](https://giraflow.dev/app).

### Views

#### Info

Consolidated overview showing model name, description, and tables for all element types (Events, State Views, Commands, Actors) with their relationships.

![Info View](docs/images/web-consolidated.png)

#### Timeline

Everything in the order of time, with lanes for systems and roles: in space with the screens above it, from top to bottom with all details, or from left to right as an overview.

![Timeline View](docs/images/web-timeline.png)

![Horizontal timeline with the opened Grill and its wireframe](giraflow/public/landing/images/tool.png)

#### Slices & Scenarios

One card for each command and view, however often it is in the timeline: JSON examples, relationships (sourced from, read by), and scenarios.

![Slices & Scenarios](docs/images/web-slices.png)

![A scenario of a command](docs/images/web-slice-expanded.png)

---

## 6. In the Terminal

`giraflow view` shows a model in the terminal.

```bash
giraflow view model.giraflow.json                        # asks which view you want
giraflow view model.giraflow.json -v timeline -e         # timeline with example data
giraflow view model.giraflow.json -v table               # tables, for documentation
giraflow view model.giraflow.json -v slice --validate    # check it first, with hints
giraflow view model.giraflow.json -v timeline -o out.txt # write to a file
```

| Option | Description |
|--------|-------------|
| `-v, --view <mode>` | Display mode (see below) |
| `-e, --example` | Show example data in the timeline |
| `-o, --output <file>` | Write to a text file |
| `--validate` | Validate against the bundled schema, and give hints about wrong references |
| `-s, --schema <path>` | Validate against a schema of your own |

Other commands: `giraflow create` (new model), `copy-schema`, `copy-ai-instructions`, `generate-slices`. `giraflow --help` shows all of them.

### View Modes

| Mode | Best For | Description |
|------|----------|-------------|
| `timeline` | Quick overview | Vertical chronological view with symbols |
| `slice` | Detailed analysis | Panels with JSON examples and relationships |
| `table` | Documentation | Tables per type with data flow tree |

### Output Example (Timeline)

```
    ●  │       @10  OrderPlaced
       │            {
       │              "orderId": "ord-123",
       │              "customerId": "cust-456"
       │            }
       │
       ◆       @20  PendingOrders
       │            sourcedFrom: OrderPlaced, OrderShipped
       │
       │  ○    @30  WarehouseWorker
       │            readsView: PendingOrders
       │            sendsCommand: ShipOrder
       │
       ▶       @40  ShipOrder
       │
    ●  │       @50  OrderShipped
       │            producedBy: ShipOrder-40
```

### Screenshots

**Timeline View**

![Timeline View](docs/images/timeline-view.png)

**Timeline View with Example Data**

![Timeline View with Data](docs/images/timeline-view-with-data.png)

**Slice View**

![Slice View](docs/images/slice-view.png)

**Table View**

![Table View](docs/images/table-view.png)

