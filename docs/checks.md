# Checks and Feedback

A model may be incomplete at any time. So Giraflow makes a difference between what is broken, what probably is not meant that way, and what is not there yet.

You see it in the [editor](views.md#editor), and in the terminal with `--validate`. The [Information Completeness Check](#information-completeness-check) comes along. For your AI, Giraflow writes it into a file.

## `feedback.md`

While Giraflow shows a model, this file lies next to its wireframes: `shop.giraflow/feedback.md`. It is written again about a second after every change. This is a real one, after a few mistakes in the kitchen:

```md
# Feedback of Giraflow about kitchen.giraflow.json

Giraflow writes this after every change. Read it after each step. Changes in here are lost.

Checked: 17 elements, the last one @170

## Hints

This fits the format, but is probably not what is meant:

- GrillBoard @80: There is no event "PattiesGriled" in the timeline. Did you mean "PattiesGrilled"?
- Grill @50, wireframes/grill-50.html: "pattiesToGrill" is not in the example of GrillBoard. It gets a red dashed frame

## Still open

Not wrong, only not there yet:

- No wireframe (a system needs none): Counter @140
- No example values: FinishBurger @110
- Commands without a scenario: FinishBurger, HandOverOrder
- Views without a scenario: AssemblyBoard, CounterBoard
```

With [the instructions](with-your-ai.md), your AI reads it after each step and repairs what it has got wrong, without you having to copy messages.

In the browser version, the file is only there if you have allowed Giraflow to write into the folder.

## Errors

The text is not JSON, or something does not fit [the format](format.md): a field is missing or has the wrong kind of value. Giraflow says where, and goes on showing the last state without an error.

## Hints About the Model

- A name that is not in the timeline, and what may be meant
- A command that nobody sends, or that no event comes from
- An event that comes from nowhere
- An event before the command that leads to it
- A view that is only there after somebody reads it
- The same element twice at the same place
- A chapter in which nothing happens

Hints never keep you from saving.

## Hints About Wireframes

- The file does not exist
- It shows or enters something that the view or the command does not have
- Nothing on it sends the command of the actor
- It does not say which device it is made for
- It has scripts of its own, or loads something from another address

## Information Completeness Check

A model is complete when everything that somebody sees comes from somewhere, and everything that somebody enters is there for somebody. Giraflow follows this through the example values. You do not have to connect any fields. It asks:

- **A view** shows something that no event says: *Where does "total" come from?*
- **An event** says something that its command does not carry, and that was not known before
- **An actor** sends something that they neither see nor enter: *How does Customer know "repair"?* For this, the actor needs a [wireframe](wireframes.md) that is connected with the model.
- **Somebody enters something** and no view ever shows it: *Who needs "customer"?*

These are questions, not mistakes, and there are fewer of them than you may fear. Giraflow does not ask about new ids and times, about elements without example values, or twice about the same field.

If the value is calculated, there are two ways to answer, and both help whoever builds it:

- A [scenario](scenarios.md) that shows how it comes about
- A `note` on the element that names the field: `"note": "The total is the price and the extra cost"`

## Still Open

Actors without a wireframe, elements without example values, commands and views without a [scenario](scenarios.md), and a long timeline without [chapters](format.md#chapter). There is no hurry with these. But before somebody writes code, the list should be short.

## What Giraflow Cannot See

Whether the values are right, whether three stamps in the events are three stamps on the card, and whether the story makes sense. You see that best in [the story](views.md#story).

## In the Terminal

```bash
giraflow view shop.giraflow.json -v table --validate
```

This gives the errors, the hints and the questions of the Information Completeness Check without a browser.
