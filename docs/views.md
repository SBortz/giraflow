# Views

The same model, looked at in different ways. The tabs are at the top: **Timeline**, **Slices & Scenarios**, **Info**, **Editor** and **How-To**.

## Timeline

The three buttons at the right choose how it lies. Giraflow remembers what you have chosen.

### In Space

Actors stand at the top with their screens above them, commands and views in the middle, events at the bottom. Each role and each system has a lane, and lines show what is connected with what.

![The timeline in space, with the screens of the guest and the grill](images/web-space.png)

- Drag to move, use the wheel to zoom, the right button or the cube at the bottom to turn. **Fit** shows everything.
- Click a card to follow its path. The arrow keys go to the next one, and Esc lets go.

### From Top to Bottom

A list of all elements, and next to it every one with all its details. This is the best one for reading and checking.

![The vertical timeline of the kitchen](images/web-timeline.png)

### From Left to Right

An overview as on a whiteboard. Click a card, and its details open at the side.

![The horizontal timeline, with the grill opened](images/web-horizontal.png)

## Chapters

If the model has [chapters](format.md#chapter), their names stand in blue above the timeline and stay in sight when you move it. A click goes to a chapter. In space, each one has a room of its own. From top to bottom, they are headings that you can close.

![The first two chapters of the shopping cart](images/web-chapters.png)

## Story

**Story** goes through the timeline step by step, from the beginning or from what is marked. Each step comes forward large, with what has led to it. This is how you show a model to people who have never read a line of code.

![A step of the story: the view of the grill leads to its screen](images/web-story.png)

| Key | |
|---|---|
| `→` `←` | The next step, the step before |
| Space | Let it run, or stop it |
| Home, End | To the first or the last step |
| Esc | End the story |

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

## Editor

The model as text. Mistakes and [hints](checks.md) are underlined and listed below, and a click on one goes there. Ctrl+S (Cmd+S on a Mac) saves.

![The editor, with a hint about a name that is spelled wrong](images/web-editor.png)

If the file has been changed elsewhere meanwhile, Giraflow asks which version counts. Nothing is replaced that you have not seen.

The examples at giraflow.dev/app stay as they are. If you change one, you get a copy of your own, and **Download** makes a ZIP file of it.
