# In the Terminal

All of this comes with the [installed version](getting-started.md#installed). `giraflow --help` lists it too.

## `giraflow`

Shows a model in the browser and watches its file.

```bash
giraflow                       # the model in this folder, or a choice
giraflow shop.giraflow.json
giraflow shop.giraflow.json --port 8080 --no-open
```

| Option | |
|---|---|
| `-p, --port <port>` | Another port than 4321 |
| `--no-open` | Do not open the browser |
| `--host <address>` | Let other computers reach it too, for example `0.0.0.0`. They can then change the models in this folder. Without it, only this computer can |

## `giraflow view`

Shows a model right in the terminal.

```bash
giraflow view shop.giraflow.json                        # asks which view you want
giraflow view shop.giraflow.json -v timeline -e         # with example values
giraflow view shop.giraflow.json -v table --validate    # check it first, with hints
giraflow view shop.giraflow.json -v timeline -o out.txt # write to a file
```

| Option | |
|---|---|
| `-v, --view <mode>` | `timeline` for an overview, `slice` for examples and connections, `table` for a list of everything |
| `-e, --example` | Show the example values in the timeline |
| `-o, --output <file>` | Write to a text file |
| `--validate` | [Check it](checks.md) against the format, give hints, and ask about [information completeness](information-completeness.md) |
| `-s, --schema <path>` | Check it against a schema of your own |

This is the timeline:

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

And this is one slice after the other:

![Slices in the terminal, with examples and connections](images/slice-view.png)

## Begin a Model

| Command | |
|---|---|
| `giraflow create [output]` | Asks for the elements, one after the other, and writes a model |
| `giraflow copy-example [name]` | Copies an [example](getting-started.md#examples) |
| `giraflow copy-starter model.giraflow.json [folder]` | Begins [an application](building.md#begin-with-the-starter-kit) from a model |
| `giraflow copy-ai-instructions` | Copies the [instructions for your AI](with-your-ai.md) |
| `giraflow copy-schema` | Copies the [schema](format.md#the-schema) |

`create` and `copy-example` do not replace files that exist, except with `--force`.

## `giraflow generate-slices`

Writes `slices.json` for [the implementation](to-code.md) into the folder of the model. While Giraflow shows a model, it does this by itself.

```bash
giraflow generate-slices shop.giraflow.json
```
