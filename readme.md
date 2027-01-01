<img src="docs/images/Gira.png" alt="Giraflow" width="300">

<img src="giraflow/public/landing/images/art-band.webp" alt="One picture in two halves: patches like the coat of a giraffe, and shapes that lie freely around several dots" width="100%">

# Giraflow


**The whole spec of your software. One open file in your repo.** Giraflow is an open format. It says what your system does, step by step, with the data, the screens and the rules, and describes it with [Event Modeling](https://eventmodeling.org/). You check it in next to your code. Free, without an account, MIT license.

Giraflow also shows the file, as a timeline that everybody understands. Talk about your system with your AI: it writes the file, and you see every change the moment it happens.

**[giraflow.dev](https://giraflow.dev)** · **[Watch the film, 1:46](https://youtu.be/Wvn32YlNhZ4)** · **[Open it in the browser](https://giraflow.dev/app)** · **[Documentation](https://giraflow.dev/docs/)** · `npm install -g giraflow`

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

## The Model

A model is one JSON file. This one shows the whole cycle, **Event → View → Actor → Command → Event**:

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

| Type | Symbol | Naming | Description |
|------|--------|--------|-------------|
| `event` | ● | Past tense (`OrderShipped`) | Something that happened |
| `state` | ◆ | Noun (`PendingOrders`) | Read model built from events |
| `actor` | ○ | Role (`WarehouseWorker`) | Who reads views and sends commands |
| `command` | ▶ | Imperative (`ShipOrder`) | Intent to do something |

Next to it, [scenarios](https://giraflow.dev/docs/scenarios) say what happens otherwise, and [wireframes](https://giraflow.dev/docs/wireframes) show what somebody sees.

---

## Try It

```bash
npm install -g giraflow
giraflow copy-example kitchen
giraflow kitchen.giraflow.json
```

The browser opens at `http://localhost:4321`. Without installing anything: [giraflow.dev/app](https://giraflow.dev/app).

![The kitchen in four chapters](docs/images/web-overview.png)

---

## Documentation

| | |
|---|---|
| **[Getting started](https://giraflow.dev/docs/getting-started)** | In the browser without installing anything, or installed |
| **[Working with your AI](https://giraflow.dev/docs/with-your-ai)** | You talk, the model grows |
| **[Event Modeling in ten minutes](https://giraflow.dev/docs/event-modeling)** | The four elements, and how they lead to each other |
| **[The format](https://giraflow.dev/docs/format)** | Every field of a `.giraflow.json` |
| **[Scenarios](https://giraflow.dev/docs/scenarios)** | What happens otherwise |
| **[Wireframes](https://giraflow.dev/docs/wireframes)** | What somebody sees, filled from the model |
| **[Views](https://giraflow.dev/docs/views)** | Timeline, story, slices, info, editor |
| **[Checks and feedback](https://giraflow.dev/docs/checks)** | What does not fit, for you and for your AI |
| **[Information Completeness Check](https://giraflow.dev/docs/information-completeness)** | Where everything comes from, and who needs it |
| **[In the terminal](https://giraflow.dev/docs/terminal)** | Every command |
| **[From model to code](https://giraflow.dev/docs/to-code)** | Slices, status, BoundlessDB |
| **[Stacks](https://giraflow.dev/docs/stacks)** | What to build it with, and how each kind of card becomes code |
| **[Your data stays with you](https://giraflow.dev/docs/privacy)** | What goes where, which is nowhere |
| **[Why a file](https://giraflow.dev/docs/why)** | And why this one |

The same pages are in [`docs/`](docs/README.md). More models to look at are in [`example-giraflows/`](example-giraflows), and [the kitchen of BoundlessDB](https://github.com/SBortz/boundlessdb/tree/main/examples/kitchen) is one with its implementation.

## License

[MIT](LICENSE)
