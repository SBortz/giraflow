# The Format

A model is one JSON file whose name ends with `.giraflow.json`. This page has every field.

```json
{
  "$schema": "https://www.giraflow.dev/giraflow.schema.json",
  "name": "Simple Order Flow",
  "description": "From the order to the parcel",
  "version": "1.0.0",
  "timeline": [
    {
      "type": "event",
      "name": "OrderPlaced",
      "tick": 10,
      "system": "Shop",
      "example": { "orderId": "ord-123", "amount": 99.99 }
    },
    {
      "type": "state",
      "name": "PendingOrders",
      "tick": 20,
      "sourcedFrom": ["OrderPlaced", "OrderShipped"],
      "example": { "orders": [{ "orderId": "ord-123", "amount": 99.99 }] }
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
      "example": { "orderId": "ord-123", "carrier": "DHL" }
    },
    {
      "type": "event",
      "name": "OrderShipped",
      "tick": 50,
      "producedBy": "ShipOrder-40",
      "example": { "orderId": "ord-123", "carrier": "DHL" }
    }
  ]
}
```

With the line `$schema`, editors like VS Code complete the fields and mark mistakes.

## The File

| Field | | |
|---|---|---|
| `name` | required | The name of the system |
| `timeline` | required | The elements, see below |
| `description` | | One or two sentences |
| `version` | | Your own version of the model |
| `specifications` | | [Scenarios](scenarios.md) for commands and views |
| `$schema` | | `https://www.giraflow.dev/giraflow.schema.json` |

## Every Element

| Field | | |
|---|---|---|
| `type` | required | `event`, `state`, `actor` or `command`. There is also [`chapter`](#chapter) |
| `name` | required | See [how they are called](event-modeling.md#four-kinds-of-cards) |
| `tick` | required | The place on the timeline, a whole number |
| `note` | | Something that cannot be seen anyway, for example why this step matters. [The story](views.md#story) shows it |

### `tick`

Elements are shown in ascending order, wherever they stand in the file. Steps of 10 leave room for more. The same name may be there several times with different ticks: that is how a view shows a new state.

## Event

```json
{ "type": "event", "name": "OrderShipped", "tick": 50, "producedBy": "ShipOrder-40", "example": { "orderId": "ord-123" } }
```

| Field | | |
|---|---|---|
| `producedBy` | | The command that leads to it, as name and tick: `ShipOrder-40` |
| `system` | | Another system that it comes from. Each one gets a lane |
| `example` | | The data of the event |

An event should have one of `producedBy` and `system`, otherwise there is a [hint](checks.md).

## View

In the file it is called `state`.

```json
{ "type": "state", "name": "PendingOrders", "tick": 20, "sourcedFrom": ["OrderPlaced", "OrderShipped"], "example": { "orders": [] } }
```

| Field | | |
|---|---|---|
| `sourcedFrom` | required | The names of the events that it is made of, also those which come later |
| `example` | | What the view shows at this place |
| `status` | | How far the [implementation](to-code.md) is |
| `attachments` | | [More about it](#attachments) |

## Actor

```json
{
  "type": "actor",
  "name": "WarehouseWorker",
  "tick": 30,
  "readsView": "PendingOrders",
  "sendsCommand": "ShipOrder",
  "role": "Warehouse",
  "wireframes": ["wireframes/warehouse-worker-30.html"]
}
```

| Field | | |
|---|---|---|
| `readsView` | required | The view they look at. Several as a list, an empty list for none |
| `sendsCommand` | | What they do. Leave it out if they only look |
| `role` | | Groups actors into a lane |
| `wireframes` | | [What they see](wireframes.md) |

## Command

```json
{ "type": "command", "name": "ShipOrder", "tick": 40, "example": { "orderId": "ord-123", "carrier": "DHL" } }
```

| Field | | |
|---|---|---|
| `example` | | What the command carries |
| `status` | | How far the [implementation](to-code.md) is |
| `attachments` | | [More about it](#attachments) |

## Chapter

A heading in the timeline. It is not something that happens, but says what the next part is about.

```json
{ "type": "chapter", "name": "Filling the cart", "tick": 35, "note": "The customer looks around and changes their mind" }
```

Everything from its `tick` on belongs to it, until the next chapter begins. So there is no end to keep up to date. An element with the same tick is the first one in it. The `note` is one sentence, and [the story](views.md#story) begins the chapter with it.

From about 25 elements on, chapters help everybody to find their way. A good one is a part of the story with a name that people would use: "Ordering", not "Part 2".

## Attachments

Commands and views can have more with them: pictures, links, notes and files.

```json
{
  "type": "command",
  "name": "ShipOrder",
  "tick": 40,
  "attachments": [
    { "type": "note", "label": "Costs", "content": "From 50 euros on, shipping is free" },
    { "type": "link", "label": "Carrier", "url": "https://example.com/api" },
    { "type": "image", "label": "Old form", "path": "attachments/form.png" }
  ]
}
```

`type` and `label` are required. A picture or a file has a `path` in the folder of the model, a link a `url`, a note its text in `content`.

## The Schema

[giraflow.schema.json](https://www.giraflow.dev/giraflow.schema.json) describes the format for programs. `giraflow copy-schema` puts it into the current folder.

An incomplete model is allowed, it is work in progress. What does not fit together gets [hints](checks.md), not errors.
