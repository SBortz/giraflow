# Giraflow

**The whole spec of your software. One open file in your repo.** Giraflow is an open format: a readable JSON file that says what your system does, step by step, with the data, the screens and the rules. You check it in next to your code.

This package shows the file as a timeline that everybody understands, and checks it. Talk about your system with your AI: it writes the file, and you see every change the moment it happens.

![The timeline in space](https://raw.githubusercontent.com/SBortz/giraflow/main/docs/images/web-space.png)

## Installation

```bash
npm install -g giraflow
```

## Quick Start

```bash
giraflow my-model.giraflow.json
```

This starts a local server and opens your browser. Every change of the file is shown at once, and what is new lights up.

## Talk to Your AI

Without installing anything, this also works in the browser: [giraflow.dev/app](https://giraflow.dev/app#start). Nothing leaves your computer.

```bash
giraflow copy-ai-instructions
giraflow
```

Then say to the AI that you use anyway, in the same folder:

> Read giraflow-ai-instructions.md. Then let us talk about my system, and write the model step by step, with a wireframe for every actor.

It only has to be able to edit a file.

## Options

| Option | Description |
|--------|-------------|
| `-p, --port <port>` | Port to run server on (default: 4321) |
| `--host <address>` | Let other computers reach it too, for example `0.0.0.0`. They can then change the models in this folder (default: only this computer) |
| `--no-open` | Don't open browser automatically |
| `-h, --help` | Show help |

```bash
# Custom port
giraflow model.giraflow.json --port 8080

# Without auto-opening the browser
giraflow model.giraflow.json --no-open
```

## Views

Switch between views using the navigation bar in the browser.

### Timeline

Events, views, commands and actors in the order of time, with chapters above them and the screens of the actors on their devices. Click a card to see its details and follow its path.

![Timeline View](https://raw.githubusercontent.com/SBortz/giraflow/main/docs/images/web-overview.png)

### Story

Goes through the model step by step, with the arrow keys or by itself.

![A step of the story](https://raw.githubusercontent.com/SBortz/giraflow/main/docs/images/web-story.png)

### Slices & Scenarios

Each command and view once, with JSON examples and scenarios.

![Slice View](https://raw.githubusercontent.com/SBortz/giraflow/main/docs/images/web-slices.png)

A scenario:

![Scenario](https://raw.githubusercontent.com/SBortz/giraflow/main/docs/images/web-slice-expanded.png)

### Info

Consolidated tabular overview of all elements grouped by type.

![Table View](https://raw.githubusercontent.com/SBortz/giraflow/main/docs/images/web-consolidated.png)

## In the Terminal

`giraflow view model.giraflow.json` shows the model in the terminal, `giraflow create` begins a new one, `giraflow --help` lists the rest.

## See Also

[**BoundlessDB**](https://boundlessdb.dev), the sister project: an event store for TypeScript without streams. Design it with Giraflow, build it with BoundlessDB.

## File Format

Models are JSON files following the [Giraflow JSON Schema](https://github.com/SBortz/giraflow/blob/main/giraflow.schema.json). A minimal example:

```json
{
  "$schema": "https://www.giraflow.dev/giraflow.schema.json",
  "name": "My Model",
  "timeline": [
    { "type": "event", "name": "OrderPlaced", "tick": 10 },
    { "type": "state", "name": "OrdersSV", "tick": 20, "sourcedFrom": ["OrderPlaced"] },
    { "type": "actor", "name": "WarehouseWorker", "tick": 30, "readsView": "OrdersSV", "sendsCommand": "ShipOrder" },
    { "type": "command", "name": "ShipOrder", "tick": 40 },
    { "type": "event", "name": "OrderShipped", "tick": 50, "producedBy": "ShipOrder-40" }
  ]
}
```

[The format](https://giraflow.dev/docs/format), [scenarios](https://giraflow.dev/docs/scenarios) and [wireframes](https://giraflow.dev/docs/wireframes) are explained in the documentation. See more in the [examples directory](https://github.com/SBortz/giraflow/tree/main/example-giraflows).

## Links

- [Documentation](https://giraflow.dev/docs/)
- [GitHub](https://github.com/SBortz/giraflow)
- [Changelog](https://github.com/SBortz/giraflow/blob/main/CHANGELOG.md)
- [JSON Schema](https://github.com/SBortz/giraflow/blob/main/giraflow.schema.json)
- [Examples](https://github.com/SBortz/giraflow/tree/main/example-giraflows)
