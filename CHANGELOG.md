# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

### Added

- **[Building it with your AI](docs/building.md)**, a new page for people: what matters when the model becomes software, and what we have learned when nine agents built a kitchen from one.
- **The instructions for your AI say how to build it.** First it settles five things with you. Then everything runs simulated in the browser, without a server and without an account. Each slice goes to a new agent that sees only its own part, and is built and checked in a loop until nothing relevant is found any more. Questions come back to you instead of guesses. In the end, one that has written none of the code compares everything with the model.
- **The starter kit.** `giraflow copy-starter shop.giraflow.json` makes a film of the software in use from any model, before there is any code: the place in 3D with the people and their screens, or all screens at once, and the timeline as the control. Slice by slice it becomes the real application, and says how many are built.
- **Watch the software at work.** The first version is like a film: the place where the software is used, in 3D, the real screen of whoever you follow, and the timeline of the model as the control.
- **Your page tells the story.** With `steered`, the embedded timeline becomes the control of a film, a 3D scene or a demo that you show yourself: all chapters and steps as a bar, and the timeline below it, always at the same step. And a page can bring the model itself, without an address. See [In your own page](docs/embedding.md#your-page-tells-the-story).

### Changed

- **A model does not say how far the work on it is.** `status` of commands and views is gone from the documentation and the instructions for your AI. A model says what the system does, and a slice is done when its scenarios pass. Older models with a `status` still open.

## [0.14.0] - 2027-01-02

### Added

- **Day and night.** The small moon at the top right makes the whole page dark, also the timeline in space and the story, and the sun makes it light again. Blue, orange and green stay what they are. Giraflow remembers it in your browser. It begins light, whatever the system prefers.
- **`?theme=dark` in the address** does the same, for a recording, a stage, or a model in your own dark page. See [On a dark page](docs/embedding.md#on-a-dark-page).

## [0.13.0] - 2027-01-01

### Added

- **See in the timeline what is to check.** A red wavy line is under what does not fit or may be missing, and the details of the card say why. **To check** above the timeline lists all of it: what does not fit the format, hints, and the Information Completeness Check. A click leads to the card.

### Changed

- **The tab "Editor" is called "JSON" now**, because that is what it shows.
- **It knows the wireframes**, too. So it gives hints about them, and asks how somebody knows what they send.

## [0.12.0] - 2027-01-01

### Added

- **Information Completeness Check.** Does everything that somebody sees come from somewhere, and does somebody need what is entered? Giraflow follows the example values through the model and asks about the gaps, without any fields to connect. In `feedback.md` for your AI, in the editor, and with `--validate`. Questions, never errors. See [Checks and feedback](docs/checks.md#information-completeness-check).
- **A model in any page.** `<iframe src="https://giraflow.dev/embed?model=https://…/shop.giraflow.json">` shows the timeline and the story of a file that is somewhere on the web, with its wireframes. See [In your own page](docs/embedding.md).

## [0.11.0] - 2027-01-01

### Changed

- **Cards show everything.** All fields with everything inside of them, and the whole name. A card is as high as it has to be, and its lane grows with it. What carries much can be seen from far away.
- **Names and values stand apart**, in two columns. The color and the quotes say whether a value is a text, a number, or true and false. The same in the details beside the timeline and in the story.

## [0.10.0] - 2026-12-28

### Changed

- **One timeline, the one in space.** The vertical and the horizontal one are gone. Everything that only they could do has a place there: details with the wireframe at the side, chapters, and the look straight from the front with a click on the cube.
- **All examples have chapters**, the kitchen first of all.

### Added

- **On a phone**, a swipe leads to the next step of the story, and a large button starts it.
- **The timeline as a list** for screen readers. A browser that cannot show 3D gets it too.

## [0.9.0] - 2026-12-28

### Added

- **Chapters.** `{ "type": "chapter", "name": "Ordering", "tick": 305 }` is a heading in the timeline, until the next one begins. The names stand in blue above the timeline and stay in sight, a click goes there. In space, each chapter has a room of its own, from top to bottom it can be closed. The story begins each one with its name, and the filter can show only one. Also in Info, in the terminal, in the checks and in the AI instructions.
- **The shopping example** is a new one: one story in five chapters, with all wireframes and scenarios. The other long examples have chapters too.
- **Documentation at [giraflow.dev/docs](https://giraflow.dev/docs/)**: getting started, working with an AI, Event Modeling in ten minutes, every field of the format, scenarios, wireframes, all views, checks, the terminal, the way to code, and what happens with your data.

### Changed

- **AI instructions**: an AI asks which stack you want, instead of always taking the same one. If you have no wish, it suggests BoundlessDB, and it knows where the patterns are explained and where there is a whole application to read. They also say how a command refuses, how it gets its data, and how a wireframe becomes a page.

## [0.8.1] - 2026-12-28

### Security

- **Wireframes are closed.** They know the model, and a script in one could have sent it elsewhere. Now only the scripts that Giraflow brings run in them, and nothing is loaded from or sent to elsewhere, in the installed version too. Whoever had scripts or things from other addresses in a wireframe gets a hint.

## [0.8.0] - 2026-12-28

### Added

- **Feedback for your AI.** After every change, Giraflow writes into `feedback.md`, next to the wireframes of the model, what does not fit and what is still missing. So an AI knows it without seeing Giraflow, in the browser version too. If you use Git, you may want to ignore this file.
- **Wireframes are checked**: files that are missing, values that the view or the command does not have, buttons that send nothing, and what is loaded from elsewhere. Also in the terminal, with `--validate`.
- **More hints about the model**: events in scenarios that do not exist, elements that are there twice, and views that are only there after somebody reads them.

### Changed

- **AI instructions**: how a wireframe shows only what matters at this moment, in the structure of the later page, how it should look, how a story begins before anything has happened, and that views have to add up. Also how to show different states with one wireframe, how to go on with a model that is there already, and how to check without Node.

## [0.7.0] - 2026-12-28

### Added

- **Work with your AI in the browser version, without installing anything.** Choose a folder, copy one sentence to your AI, and watch the model grow. Every change of the files is shown at once, also of the wireframes, and new models appear by themselves. It can save too, and asks if both sides have changed something. With Chrome or Edge on a computer.
- **Nothing leaves your computer.** The browser version is not even allowed to connect to anywhere else, and works on when the network is gone.

### Changed

- **AI instructions**: they begin with how to work in a conversation. Every actor gets a wireframe at once, with example values, instead of at the end or only when somebody asks.
- **The fonts come with Giraflow.** They were loaded from Google before, also by the installed version.

### Fixed

- **Story**: a wireframe that was changed meanwhile was still shown as before.

## [0.6.1] - 2026-12-28

### Changed

- **The timeline opens in space.** Whoever chooses another view keeps it, and a browser that cannot show it gets the vertical one.
- **In space, you always stay in front of the timeline.** It can still be turned and tilted, but no longer until you look along it or from behind.

### Fixed

- **Vertical timeline**: a click right after switching to it could be lost, and another element was marked.

## [0.6.0] - 2026-12-27

### Added

- **The timeline in space**: actors at the top, commands and views in the middle, events at the bottom, with a framed lane for each role and system, and all connections between them. Click a card to follow its path. It can be turned all around, with the cube also with one finger. Wireframes stand above it on the phone, tablet or desktop they are made for.
- **Wireframes as on a phone or a tablet**, also in the other views. `<meta name="viewport" content="width=390">` says what a wireframe is made for.
- **Find** an element by its name, and see the whole way that leads to it and on from it. The details link forward too: who sends a command, what it leads to, which views show an event.
- **"Back" closes** the details, one place alone or the story before it leaves the page.
- **Story**: goes through the timeline step by step, from the beginning or from what is marked. Each step comes forward large, with what has led to it, and the whole timeline stays in sight behind. The arrow keys turn the pages. A `note` on an element says what cannot be seen anyway.
- **Watch an AI, or anybody else, change the model**: what is new or changed lights up, is listed, and the timeline goes there. New cards appear one after the other. "Follow" can be switched off, and whoever reads something is not taken away from it.
- **One place alone**: a view with every event that made it what it is and who sees it, or a command with who sends it and what comes of it. The arrows next to its name lead to its other places.
- **Wireframes show the state of the model** at their place in the timeline, and what the actor clicks: `data-show`, `data-each`, `data-input` and `data-command`. In space, the line to the command starts at the button. What the view does not have is marked.
- **A hint for commands that nobody sends.** Three of them in the examples have a sender now.
- **Lines in the horizontal timeline** show what the selected card is connected with. They run through the space between lanes and columns, around all other cards.

### Changed

- **New landing page and README**: they begin with the conversation with your AI.

### Fixed

- **The filter** left the commands and views of a hidden role behind, did nothing in the horizontal timeline, and was forgotten with every change of the tab. Now you choose roles, actors or systems and see their whole part: what they see, what they do, and what comes of it. It works in both timelines and stays until another model is opened.
- **Horizontal timeline**: a card at the right edge disappeared behind its own details when clicked. It stays in sight now.
- **Shopping example** pointed to a wireframe that does not exist.

## [0.5.0] - 2026-12-27

### Added

- **Giraflow checks the model** and gives hints, in the editor and with `giraflow view --validate`: names that do not exist (and what may be meant), commands without an event, events without an origin, results before their command. Hints never keep you from saving.
- **The editor underlines** what does not fit the format or breaks the JSON. A click on a message goes there.
- **A small kitchen as the first example**, and a legend for the symbols.
- **Scenarios and wireframes are documented** in the README, the How-To and the AI instructions.
- **One address for the schema**: `https://www.giraflow.dev/giraflow.schema.json`. Editors like VS Code complete and check with it, without a copy of the file.

### Changed

- **Text is easier to read**: darker colours for text, the bright ones for surfaces, and one font for everything that belongs together.
- **Horizontal timeline**: cards are half as high, with buttons for the zoom and "Fit". What is selected is shown next to the timeline instead of covering it.
- **References lead to the element**, and arrow keys to the next one.
- **Slices** shows the chosen one instead of all of them in one long page.
- **On a phone**, nothing is cut off any more.
- **Only this computer reaches the preview server.** It used to answer everybody in the network. To allow that again, start it with `--host 0.0.0.0`.
- **Web version: the examples stay as they are.** Whoever changes one gets a copy, which is listed under "Yours" and can be deleted.
- **The editor saves the text as it is**, without formatting the whole file. Line ends stay too.
- **`copy-example` and `create`** do not replace files any more, except with `--force`.
- **`given` in a scenario can be a list** of several events. Giraflow writes such lists to `slices.json` when several events lie between two places of a view.
- **Many events before a command** are one line that can be opened. Slices of large models open in seconds instead of a minute.
- **`giraflow view -v slice`** shows what a command produces and all ticks of the events.

### Fixed

- **How-To and AI instructions** named a wrong folder for wireframes and a wrong file for the slices.
- **`giraflow view -v timeline`** no longer asks a question, so it works in scripts. `--help` lists the commands once.
- **Another tab** begins at its top.
- **Messages of `--validate`** only say what is wrong with an element as what it claims to be, not as each of the four kinds.
- **Examples**: a scheduler sent a command that did not exist, and an image was started before its command.
- **Unsaved text got lost** when switching tabs, reloading, opening another file or when the file changed on the disk. The editor asks now, and if somebody else has changed the file, you choose which version counts. Saving never replaces a change you have not seen.
- **Live reload stopped** after the first change with editors that replace the file when they save, after a Git checkout and after switching files.
- **Incomplete models** no longer freeze the app or leave a white page: missing `example`, `sourcedFrom` or `timeline`, text that is not JSON. A broken file can be repaired in the editor.
- **Timeline Scenario left out events**: only the first event between two places of a view was shown, also in `slices.json`. Events between a command and its result were missing too, and ticks of 0 and below.
- **The order in the file does not matter any more**, only the tick.
- **Horizontal timeline**: elements with the same tick stand side by side instead of covering each other, the names of the lanes scroll along, and the opened element follows changes of the file.
- **Vertical timeline**: elements with the same tick can be reached one by one.
- **`readsView` with several views**: the actor shows up under "Read By" of each.
- **Scenarios with only an initial state** were empty. Several specifications for the same name lost all but the first. Info showed the sources of a view from its first place only.
- **`giraflow create`** offers the commands for `producedBy`, so that the reference is right.
- **Changing tabs** keeps the place in the timeline and in the slices.
- **An empty folder** says how to start instead of loading forever.
- **Characters like ü** could break in large files when saving.
- **The terminal commands** say what is wrong instead of showing a stack trace: broken JSON, port in use, unknown view, Ctrl+C.

### Security

- Other web pages open in the same browser could change and read models through the preview server. Now only its own page can.
- The browser could open any file on the computer as a model. Now only models in the folder.
- Scripts in wireframes run in a sandbox and cannot reach the model.
- An address like `/wireframes/%` ended the server.

## [0.4.9] - 2026-12-27

### Changed

- **`sendsCommand` is optional**: leave it out for actors who only look at a view. `giraflow create` already called it optional, but the schema demanded it.

### Fixed

- **Examples**: coloring wishlist, habit tracker and todo app did not pass `giraflow view --validate`.
- **`giraflow --version`** always said 1.0.0.

## [0.4.8] - 2026-12-27

### Changed

- **Calmer look**: scenarios, the active tab and the selected slice are marked with a tinted surface instead of a line on one side.
- **New landing page**, in one look with [BoundlessDB](https://boundlessdb.dev), the sister project. README and landing page describe what the current version does.

### Fixed

- **Coloring wishlist example**: the popular pictures are drawn in the wireframe now. It pointed to image files that did not exist.

## [0.4.7] - 2026-12-25

### Fixed

- **Attachments**: images and files attached to commands and states are shown by the installed version. The server did not know the `/attachments/` route, only the development mode did. Only files the model refers to are served.
- **Wireframes**: `wired-progress`, `wired-spinner`, `wired-toggle`, `wired-fab`, `wired-item` and filled `wired-card` no longer crash. They need roughjs 4.4, a newer version had been installed.

## [0.4.1] - 2025-02-01

- **Add Giraflow from web interface**: Added a button to the web interface to add a new giraflow model. This will create a new giraflow model in the current directory.

### Added

- **Public Website Mode**: Giraflow can now be hosted as a public website for sharing models without requiring local installation. Run with `npm run dev:public` or deploy the built public version.
- **JSON Editor**: Integrated JSON editor for editing the model directly in the browser. In local mode, changes can be saved to the file. In public mode, changes are session-only.
- **Editable Wireframes**: Wireframe HTML files can now be edited directly in the browser with a code editor. In local mode, changes are persisted to disk. In public mode, changes are session-only.
- **Create New Wireframes**: When adding a new wireframe path in the JSON that doesn't exist yet, a default template is automatically shown. In local mode, clicking "Create" saves the new file to disk.
- **Save Model to File**: The JSON editor now includes a "Save" button (local mode only) to persist changes directly to the `.giraflow.json` file.
- **Image Support in Wireframes**: Wireframe viewers now support image files (PNG, JPG, GIF, SVG, WebP) in addition to HTML files.
- **Extended Shopping example**: Generated wireframes for the shopping example.
- **How-to Guide**: Added a how-to guide for how to use the giraflow tool in general.

### Changed

- **Removed `externalSource` field from schema**: This field is no longer necessary as the `system` field now handles external system references.

## [0.3.7] - 2025-01-30

### Changed

- **Reworked AI instructions**: Fine-tuning of ai instructions
- **Coloring pictures example**: Put in a download image flow into the example
- **Status field in model**: Added a status field to the schema for the AI to put implementation status into it.

## [0.3.6] - 2025-01-29

- **Slices file generation**: To help AI understand the model, the application generates a slices.json file in the assets.
- ** Actor reads multiple state views**: The model didn't support actors reading multiple state views. This is now possible.
- **Default Port**: Is now 4321

## [0.3.5] - 2025-01-29

- **Support for multiple lanes**: Event Models should be able to support multiple lanes in order to work with multiple systems / actors in different roles. This is now possible.

## [0.3.2] - 2025-01-29

- **Timeline view is default**: Made timeline view the central view.


## [0.3.1] - 2025-01-29

- **Data Model**: Generate data model from giraflow files instead of directly building it inside the views.
- **Stylings**: Little styling tweaks.

## [0.3.0] - 2025-01-29

### Changed

- **Timeline Master-Detail Layout**: The timeline view has been redesigned with a master-detail layout. A compact timeline on the left shows all ticks with visual lane positioning, while the right pane displays full details for each element.
- **Scroll-synchronized highlighting**: Scrolling through the detail pane automatically highlights the corresponding item in the master timeline.
- **Deep linking**: Each timeline tick has a unique URL, enabling direct navigation and browser history support.

### Fixed

- **Scroll highlighting reliability**: Replaced IntersectionObserver with scroll event listener to prevent ticks from being skipped during fast scrolling.

## [0.2.6] - 2025-01-29

### Added

- **Wireframe support for Actors**: Actor entries can now include a `wireframes` array referencing HTML files in the `.giraflow` folder. Wireframes are displayed as interactive previews in the timeline view.
- **Code/Preview toggle**: Wireframe viewer includes a toggle switch to view either the rendered preview or the HTML source code with syntax highlighting.
- **Wireframe live reload**: Changes to wireframe files trigger an automatic iframe refresh without reloading the entire page.
- **Local wired-elements bundle**: The wired-elements library is now bundled locally (`/lib/wired-elements.js`) for faster loading and offline support.

### Changed

- **Wireframe naming convention**: Wireframe files should follow the pattern `user-<tick>.html` for consistency.

## [0.2.5] - 2025-01-29

- **Fixed navigation**: Back- and forth navigation was broken. It's fixed with this minor update.

## [0.2.4] - 2025-01-29

### Changed

- **Reworked Info Page**: Events, State Views, Commands, and Actors are now deduplicated with occurrence counts. Each item displays clickable tick chips (`@1`, `@5`, etc.) that navigate directly to that position in the timeline.
- **Master-Detail Slices View**: The Slices & Scenarios view has been rebuilt as a master-detail layout for better navigation between slices.
- **Scenario Timeline**: Scenarios now display a visual timeline showing the sequence of events, commands, and state changes.
- **Example Data in Slices**: Slices now show example data for states and commands.
- **URL-based Navigation**: Tabs now update the URL hash, enabling browser back/forward navigation and deep links to specific timeline positions.
- **Timeline Styling**: Improved visual positioning of timeline points.

## [0.2.3] - 2025-01-27


### Breaking Changes
- **Moved cli functionality to giraflow live preview**: Instead of maintaining 2 different tools, the giraflow command was equipped with the cli functionality. The giraflow-cli package was removed from the project.
- **copy-schema**: With the copy-schema command you can copy the schema to the directory you're in currently.


## [0.2.2] - 2025-01-27

### Breaking Changes

- **Changed scenario data model completely**: The previous model didn't support scenarios like they are live with Event Modeling. Given-Then for States might show a state for every new event. Command-based scenarios might involve several executions of a command with different outcomes. That's now possible.
- **Only one Timeline derived scenario**: Previously there was one scenario for every occurrence within the model. This is now merged into one bigger scenario that inherits every occurrence from the timeline with respect to its position on the timeline.

### Added

- **Auto-discovery of giraflow files**: Running `giraflow` without arguments now automatically searches the current directory for `.giraflow.json` files

### Changed

- **Improved scenario visualization**: Labels (Event/Command/State names) are now displayed inside color-coded boxes with a colored left border matching their type (orange for events, blue for commands, green for state)
- **Command execution grouping**: Commands and their produced events are now visually grouped with a dashed neutral border to show they belong together
- **Removed success/failure icons from scenario headers**: Since scenarios can now contain multiple commands with mixed success/failure states, the checkmark/X icon has been removed from scenario titles
- **Updated examples to respect new model**: The FinishTodo scenario now demonstrates multiple commands with events in between, including a failing command.


## [0.1.1] - 2025-01-25

### Breaking Changes

- **Scenarios moved outside timeline**: Specifications with scenarios are now defined in a separate top-level `specifications` array instead of inline within timeline elements. This enables deduplication when the same command or state appears multiple times.

  **Before:**
  ```json
  {
    "timeline": [
      {
        "type": "command",
        "name": "CreateTodo",
        "tick": 3,
        "scenarios": [...]
      }
    ]
  }
  ```

  **After (v0.1.0):**
  ```json
  {
    "timeline": [
      { "type": "command", "name": "CreateTodo", "tick": 3 }
    ],
    "specifications": [
      { "name": "CreateTodo", "type": "command", "scenarios": [...] }
    ]
  }
  ```

### Added

- **Slice View with deduplication**: Commands and states that appear multiple times in the timeline are now shown as a single slice in the slice view with all tick references
- **Auto-generated scenarios**: Each timeline occurrence automatically generates a scenario showing the system state at that point

### Changed

- Improved scenario display: Shows element name instead of generic hints in THEN clauses
- UI refinements in web preview

## [0.0.9] - 2025-01-23

Initial release with basic timeline and scenario support.