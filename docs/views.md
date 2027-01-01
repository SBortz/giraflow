# Views

The same model, looked at in different ways. The tabs are at the top: **Timeline**, **Slices & Scenarios**, **Info**, **JSON** and **How-To**.

## Timeline

Time runs to the right. Actors stand at the top with their screens above them, commands and views in the middle, events at the bottom. Each role and each system has a lane, and lines show what is connected with what.

![The timeline of the kitchen, with the screens of the guest and the grill](images/web-space.png)

- A card shows everything that is in the example. The names of the fields stand on the left, the values on the right: texts in quotes, numbers in blue, true and false in green.
- Drag to move, use the wheel to zoom, the right button or the cube at the bottom to turn. A click on the cube goes to the next angle, also straight from the front. **Fit** shows everything.
- Click a card to follow its path. Its details open at the side: values, connections, and the wireframe. The arrow keys go to the next one, and Esc lets go.

![The grill is selected, with its wireframe at the side](images/web-details.png)

A red wavy line shows where you should look again: under a field, or under the name if it is about the whole card. **To check** at the top lists everything that does not fit the format, all [hints](checks.md) and the questions of the [Information Completeness Check](information-completeness.md). A click leads to the card, and its details say what it is about. In the story and in [other pages](embedding.md) there are no such lines.

![The list of what is to check, and the wavy lines on the cards](images/web-to-check.png)

If you use a screen reader, you get all elements as a list. A browser that cannot show 3D gets that list too.

## Chapters

If the model has [chapters](format.md#chapter), their names stand in blue above the timeline and stay in sight when you move it. A click goes to a chapter, and each one has a room of its own.

![The four chapters of the kitchen](images/web-overview.png)

## Story

**Story** goes through the timeline step by step, from the beginning or from what is marked. Each step comes forward large, with what has led to it. This is how you show a model to people who have never read a line of code.

![A step of the story: the view of the grill leads to its screen](images/web-story.png)

| Key | |
|---|---|
| `→` `←` | The next step, the step before |
| Space | Let it run, or stop it |
| Home, End | To the first or the last step |
| Esc | End the story |

On a phone, swipe from step to step. This is the best way to see a model there.

If there are [chapters](#chapters), each begins with its name, and a click on another one goes on from there.

A `note` on an element says what cannot be seen anyway. The story shows it with the step:

```json
{ "type": "event", "name": "OrderPlaced", "tick": 30, "producedBy": "PlaceOrder-20", "note": "Nobody can undo this." }
```

## Find and Filter

**Find, filter** searches by name. Below, it lists the chapters, roles, actors and systems. Choose a role, and the timeline shows only their part: what they see, what they do, and what comes of it. With a chapter too, only what of it is in there.

## One Place Alone

In the details of a card are two more buttons:

- **Only what ... here**: a view with every event that made it, and who sees it. Or a command with who sends it, and what comes of it.
- **The whole way that leads here, and on from here**: everything that belongs to it, over the whole timeline.

The names in the details are links. They lead to the element, and "Back" in the browser returns.

## Slices and Scenarios

One page for each command and each view, however often it is in the timeline: its examples, where its data comes from, who reads or sends it, and its [scenarios](scenarios.md). **JSON** downloads all of them for [the implementation](to-code.md).

![The slice of the view GrillBoard](images/web-slices.png)

## Info

Tables of all events, views, commands and actors, with where they are and what they belong to.

![Tables of the events and views of the kitchen](images/web-consolidated.png)

## JSON

The model as text, to read and to change. Mistakes, [hints](checks.md) and questions about [information completeness](information-completeness.md) are underlined and listed below, and a click on one goes there. Ctrl+S (Cmd+S on a Mac) saves.

![The JSON view, with a hint about a name that is spelled wrong](images/web-editor.png)

If the file has been changed elsewhere meanwhile, Giraflow asks which version counts. Nothing is replaced that you have not seen.

The examples at giraflow.dev/app stay as they are. If you change one, you get a copy of your own, and **Download** makes a ZIP file of it.
