# Stacks

A model does not say what it is built with. This page shows ways that we have gone ourselves, each with an application that you can look at, and the pattern that they have in common. If you use something else, the pattern still holds.

| | For | Built with | To look at |
|---|---|---|---|
| **Only the browser** | A demo, a prototype, a game | TypeScript, [BoundlessDB](https://boundlessdb.dev) in the browser | [The shopping cart](https://github.com/SBortz/understanding-eventsourcing-dotnet/tree/main/04-boundless-typescript), without its server |
| **One server** | A small application, or one for a single company | Node, BoundlessDB with SQLite | [The kitchen](https://boundlessdb.dev/docs/kitchen), the shopping cart |
| **Serverless** | Public, without looking after a server | Vercel, Supabase (PostgreSQL), BoundlessDB | The shopping cart, with [its functions](https://github.com/SBortz/understanding-eventsourcing-dotnet/tree/main/04-boundless-typescript/api) |
| **.NET** | Teams that work with C# | .NET, an event store of your choice | [Three variants of the shopping cart](https://github.com/SBortz/understanding-eventsourcing-dotnet) |

The first three are one application. The commands and views are the same, only the start is different: [Stacks at BoundlessDB](https://boundlessdb.dev/docs/stacks) shows the code for each.

## Which One

- **You do not know yet, or want to show something soon:** only the browser. This is how an AI with our instructions begins, if you do not say anything else. All actors are on one page, and other systems and devices are simulated. Nothing has to be set up, and the commands and views move to a server later as they are.
- **People should use it together:** one server, if you have one. Serverless, if you do not want to look after one.
- **Your company has a stack already:** take that. An event store without streams is not a must either. For TypeScript with streams there is [Emmett](https://event-driven-io.github.io/emmett/), for .NET [Marten](https://martendb.io).

## The Pattern

Each kind of card in the model has its place in the code.

### An Event Is a Type

With the fields of its example, and nothing else. It is stored and never changed.

```typescript
type ItemRemoved = { type: 'ItemRemoved'; data: { cartId: string; itemId: string } };
```

### A Command Is a Decision

It gets what has happened, and returns what happens now, or refuses. It does not store anything itself and does not know where it runs. So it can be tested without a database.

```typescript
export const removeItem = ({ cartId, itemId }) => ({
  // What it depends on. If something of it changes meanwhile, it decides again
  query: q => q.matchKeys({ cart: cartId }),
  // What it has to know, made from these events: here the items in the cart
  init: () => [],
  evolve: (items, { type, data }) => {
    switch (type) {
      case 'ItemAdded': return [...items, data.itemId];
      case 'ItemRemoved': return items.filter(id => id !== data.itemId);
      default: return items;
    }
  },
  // The rule. "fails" in a scenario is the message here
  decide: items => {
    if (!items.includes(itemId)) throw new Refused('This item is not in the cart');
    return [{ type: 'ItemRemoved', data: { cartId, itemId } }];
  }
});
```

This is the form that BoundlessDB takes. With other event stores, `evolve` and `decide` are the same, and a stream takes the place of the query.

### A View Is a Fold

It begins with an empty state and takes in one event after the other. `sourcedFrom` in the model is its list of events, and the example is what comes out.

```typescript
export const inventory = {
  query: q => q.matchType('InventoryChanged'),
  init: () => ({}),
  evolve: (stock, { data }) => ({ ...stock, [data.productId]: data.inventory })
};
```

### An Actor Is a Page, or a Loop

A person gets a page: it shows the view, and its buttons send the command. The wireframe says what is on it.

A system gets a loop: it reads its view, which is a list of things to do, and sends a command for each of them. What fails stays on the list, because no event has taken it off.

### A Slice Is a File

One for each command and each view, with everything that it needs. `remove-item.ts` and `add-item.ts` both work out what is in the cart, each for itself. That is on purpose: one can be changed without looking at the other.

### A Scenario Is a Test

And the timeline is one, too. A test reads the model and plays it through with the real code: [this one](https://github.com/SBortz/understanding-eventsourcing-dotnet/blob/main/04-boundless-typescript/test/model.test.ts) has 70 lines and covers the whole shopping cart. Whoever changes only the model or only the code gets to know it.

## In Which Order

1. The events as types, and the test that reads the model. It fails everywhere.
2. One slice after the other, along the timeline, until its scenarios pass.
3. The page or the loop that belongs to it. After a few slices, there is something to click.
4. Where it runs comes last. Until then, the store can be in memory.
5. One last check by somebody who has not written the code: is everything as it is in the model, and is there nothing that is not in it?
