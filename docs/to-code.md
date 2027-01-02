# From Model to Code

Giraflow does not generate code. But a model that says what everybody sees, does and refuses is most of what somebody needs to write it, a person or an AI.

## Slices

A slice is one command or one view with everything that belongs to it. It can be built and tested alone, and the next one does not depend on how it was built.

Slices are not in the model, because they follow from it. Giraflow writes them into `shop.giraflow/slices.json`, while it shows the model or with `giraflow generate-slices`. For each one there is:

- its name, and whether it is a command or a view
- where its data comes from, and which events come of it
- its examples from all places in the timeline
- its [scenarios](scenarios.md), and the one that follows from the timeline
- its [attachments](format.md#attachments)

## With an AI

The [instructions](with-your-ai.md#the-instructions) have a part about the implementation: one slice after the other, exactly the data of the model, and a question if something has to change. An AI that can start others gives each slice to a new one, which sees only its own part. In the end, one that has written none of the code compares everything with the model. If you do not say what it shall be built with, everything runs simulated in the browser first, without a server and without an account. See [Stacks](stacks.md).

How far the work is does not stand in the model, on purpose. The model says what the system does, and that stays true, whoever builds it and however far they are. What is done, [the tests](#tests-from-the-model) say, and everything else belongs wherever you keep your tasks.

## Watch Them at Work

The instructions also recommend a 3D scene of the place where the application is used: every actor is a figure that works with the real application, looks at its own view and sends its own commands. So people who read neither the model nor the code can see whether the software fits into their day. [The Scalable Kitchen](https://boundlessdb.dev/kitchen) is such a scene.

## Tests From the Model

Each scenario is a test already: given these events, when this command comes, then this happens. A test can read the JSON file and play it through against the real code. Then it says so if one of the two changes.

[The kitchen of BoundlessDB](https://boundlessdb.dev/docs/kitchen) does this: a model, its implementation, and a test that keeps both the same.

## Which Technology

A model says what happens, not what it is built with. [Stacks](stacks.md) shows ways that we have gone, from an application that runs only in the browser to serverless functions, and how each kind of card becomes code.

## With BoundlessDB

[BoundlessDB](https://boundlessdb.dev) is the sister project, an event store for TypeScript without streams. Each part of a model has its place there:

| In the model | In the code |
|---|---|
| ● Event | An event type, and its keys in the configuration |
| ▶ Command | `store.execute()` |
| ◆ View | `store.projection()` |
| Given, when, then | `scenarios()` from `boundlessdb/testing` |

More about it: [From model to code](https://boundlessdb.dev/docs/from-model-to-code) in its documentation.

[The shopping cart](https://github.com/SBortz/understanding-eventsourcing-dotnet/tree/main/04-boundless-typescript) is a whole application made this way, with its model next to it. You can [watch it decide](https://boundlessdb.dev/shop) between two customers who want the last webcam.
