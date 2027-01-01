# Event Modeling in Ten Minutes

Event Modeling describes a system as a timeline: what somebody sees, what they do, and what has happened then. Everybody can read it, also those who will never read the code. [eventmodeling.org](https://eventmodeling.org) explains the method in depth. This page is about as much of it as you need for Giraflow.

## Four Kinds of Cards

| | | Is | Is called |
|---|---|---|---|
| ● | **Event** | Something that has happened. Nobody can undo it | In the past: `OrderPlaced` |
| ◆ | **View** | What somebody has to know at this moment, made from events | A noun: `GrillBoard` |
| ○ | **Actor** | Who looks at a view and decides | A role: `Grill` |
| ▶ | **Command** | What the actor wants | An imperative: `GrillPatties` |

They always follow each other in the same way:

**Event → View → Actor → Command → Event**

An order was placed. The board at the grill shows one patty. The person at the grill sees it and reports it as done. Now it has happened: a patty was grilled. And the next board shows that.

![Events, views, commands and actors of the kitchen, in four chapters](images/web-overview.png)

## Reading a Timeline

Time runs in one direction, and there is one concrete story: the order at the beginning is the same one that is handed over at the end. There are no branches. What happens otherwise is told by [scenarios](scenarios.md).

The same view may stand there several times. `GrillBoard` first shows one patty, and after the grilling none. So one sees how it changes.

## How to Find the Events

Ask what one would write into a diary. "The guest has ordered" belongs there. "The page was opened" does not, unless somebody wants to know it later.

Three questions lead from there to the rest:

1. **Who caused this, and what did they want?** That is the command and the actor.
2. **What did they have to see before?** That is the view.
3. **Where does that come from?** From earlier events. If none explains it, something is missing in the model.

The third one is the most useful. A field in a view that no event explains is a gap which otherwise shows up while programming. The [Information Completeness Check](information-completeness.md) asks this question for you.

## Who Sees What

A view belongs to somebody who needs it. The grill does not have to know who has ordered, only how many patties are missing. The counter needs the table, but not the patties. The events are the same, the views are not.

An actor can also be a system: a scheduler, or the service of a bank. It has a view and a command too, but no wireframe. If an event comes from another system, it says so with `system`.

## Chapters

A longer timeline is easier to read with [chapters](format.md#chapter): headings like "Filling the cart", "Ordering" and "Off to shipping". They stand above the timeline and say what a part of the story is about.

## Systems and Roles

Larger models have lanes: `role` groups the actors, `system` the events. You can hide what you are not interested in, and see only the part of one role. See [Views](views.md#find-and-filter).

## Next

- [The format](format.md): how this is written down
- [The kitchen](https://giraflow.dev/app), to click through
