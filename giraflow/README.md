# Giraflow

Live preview server for `.giraflow.json` models — edit your model file and see changes instantly in the browser.

![Timeline View](https://raw.githubusercontent.com/SBortz/giraflow/main/docs/images/web-timeline.png)

## Installation

```bash
npm install -g giraflow
```

## Quick Start

```bash
giraflow my-model.giraflow.json
```

This starts a local server and opens your browser. Any changes you save to the file are reflected immediately via hot reload.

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

Chronological flow of events, state views, commands, and actors with colored symbols and example data.

![Timeline View](https://raw.githubusercontent.com/SBortz/giraflow/main/docs/images/web-timeline.png)

### Slices & Scenarios

Each command and view once, with JSON examples and scenarios.

![Slice View](https://raw.githubusercontent.com/SBortz/giraflow/main/docs/images/web-slices.png)

Expanded:

![Slice Expanded](https://raw.githubusercontent.com/SBortz/giraflow/main/docs/images/web-slice-expanded.png)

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

Scenarios and wireframes are explained in the [documentation](https://github.com/SBortz/giraflow#scenarios). See more in the [examples directory](https://github.com/SBortz/giraflow/tree/main/example-giraflows).

## Links

- [GitHub](https://github.com/SBortz/giraflow)
- [Changelog](https://github.com/SBortz/giraflow/blob/main/CHANGELOG.md)
- [JSON Schema](https://github.com/SBortz/giraflow/blob/main/giraflow.schema.json)
- [Examples](https://github.com/SBortz/giraflow/tree/main/example-giraflows)
