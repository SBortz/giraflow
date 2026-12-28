# Scenarios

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

Giraflow shows them with the command or the view, under [Slices & Scenarios](views.md#slices-and-scenarios):

![Three steps of a scenario: two patties were ordered, two are grilled, and a third is refused](images/web-slice-expanded.png)

## For a Command: Given, When, Then

The `steps` happen one after the other:

- `events-only`: what has happened before
- `command`: `when` is what the command carries. Then either `produces` with the events it leads to, or `fails` with the reason

If nothing happens, `produces` is an empty list. That is something else than a refusal, for example if somebody presses the button twice.

Several commands in one scenario show how they influence each other. In the example, the second one is refused because of the first.

## For a View: Given, Then

- `initialState` is where it starts. You can leave it out
- Each step has an event in `given`, and in `then` the state after it

If the state between two events does not matter, `given` is a list of events.

## The Timeline Scenario

Giraflow adds a scenario called "Timeline Scenario" to every command and view by itself, made of the examples in the timeline. You need not write down again what the timeline shows already.

## Which Ones Are Worth It

Those in which somebody has to decide something:

- **What is refused?** Every rule has one: not more than were ordered, only by the person who started it.
- **What about nothing?** An empty order, a list without entries.
- **What if two want the same?** The last patty, the last seat.
- **What does a view leave out?** The board at the grill does not count what is grilled already.

[In the implementation](to-code.md), each scenario can become a test.
