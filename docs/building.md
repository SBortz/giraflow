# Building It With Your AI

The model is finished, and everybody agrees with it. Now it shall become software. Giraflow does not do that, and does not want to: your AI builds, and [the instructions](giraflow-ai-instructions.md) tell it how. This page is for you. It says what matters, and what we have learned when we tried it ourselves.

![A small restaurant in 3D. Three guests sit at tables with a device each, a cook, an assembler and a counter person work behind them, and above every place hangs its real screen. Next to it are the same screens once more](images/building-everybody.jpg)

*This kitchen was built by nine agents from [a model with 17 steps](https://giraflow.dev/app). **[Watch it work](https://giraflow.dev/landing/trial-kitchen/scene.html)**, or [read the code](https://github.com/SBortz/giraflow/tree/main/trials/kitchen).*

## What Matters

1. **Begin in the browser.** Before anybody thinks about servers, everything runs simulated in the browser, with [BoundlessDB](https://boundlessdb.dev) as its memory. Nothing to set up, and you see within a short time whether it is what you meant. It can move later: [Stacks](stacks.md).
2. **Settle four things first:** what to build it with, what the place looks like where it is used, what is simulated, and what is still open in the model. Your AI makes a suggestion for each, so a "yes" is enough.
3. **One slice, one agent.** A [slice](to-code.md#slices) is one command or one view. Each goes to a new agent that sees only its own part of the model. It cannot copy from the others, so it has to follow the model.
4. **Questions, not guesses.** What the model does not say comes back to you. Answer it in the model, best as a [scenario](scenarios.md), and not only in the chat. Otherwise the next one asks again.
5. **Watch it at work.** The first version shows the place where the software is used. You follow one person after the other and see their real screens, while the story of your model happens.
6. **One last check, by somebody who has built none of it.** What is missing, what is different, and what is there that nobody has asked for?

## What We Tried

We took the smallest example, a kitchen: a guest orders, the grill grills, the assembly finishes the burger, the counter hands it over. That is four commands and three views, so seven slices.

Seven agents built one slice each, one after the other. Each had a folder with its slice, the events, a wireframe, one page about the project and a test for its own scenarios. None of them saw the code of another one. Each was done within about half a minute.

Then we put the seven together. **They fitted at the first try:** the whole timeline and all scenarios ran through. What they had in common was only the model.

## The Questions Were the Best Part

The model looked complete. The seven agents still had 18 questions. Some of them:

| Who asked | The question | What they assumed |
|---|---|---|
| Assembly, counter and "burger finished", each for itself | What if one order has several burgers? | One tap for each burger, and the order is ready when all are done |
| "Burger finished" | May a burger be finished if no patty is left? | Yes, nobody has said no |
| "Hand over" | May an order be handed over twice? | Yes, nobody has said no |
| "Place order" | Who gives the order its name? | A, B, C and so on |
| "Grill patties" | What if the cook says 3, but only 2 are missing? | Refused: "Nothing to grill" |

Our example had only one burger, so nobody had noticed. Three agents stumbled over the same gap without knowing of each other. And two commands had no scenario. Giraflow had even said so, [under "Still open"](checks.md), and we had not looked.

So before you build: **every command needs at least one scenario in which the answer is no.** Or somebody says on purpose that there is none.

## The Last Check Finds What Tests Do Not

Before the check, we changed three things in secret. The agent who checked did not know about that.

| What we had changed | Found |
|---|---|
| The counter does not show the table any more | Yes |
| Nobody can order more than five burgers | Yes |
| The test leaves out two scenarios | Yes, but the test run was red because of it, so it was easy |

It also found two things that nobody had planted: a view had one field more than the model, and somebody who was typing an order lost it as soon as the grill pressed a button. The tests had seen neither. They play commands and views, and not pages.

## Watching Shows What Nobody Has Asked

![The cook from behind, in front of a large screen that says: patties to grill, 1. Next to the scene is the same screen once more, with the step of the model above it](images/building-follow.jpg)

The scene plays the timeline of the model: the same steps, the same values, each done by the person who does it in the model. They look at their real screen, and press the real button. You can follow one of them, stop, and go on step by step.

Here somebody sees at once what is easily overlooked in a diagram. The guest has ordered, sits there, and waits. **How do they know that their food is coming?** The model does not say anything about it.

Our first scene was pretty, but the screens in it were tiny. So you saw people running around, and not the software. Since then, the instructions say: every screen can be read in the scene, is there once more next to it, and you can follow every role.

## What We Do Not Know Yet

- **Whether it works as well without us.** We led the trial ourselves, and we have written the instructions. So far, only the last scene comes from an agent that had nothing but their text to go by.
- **How it is with a large model.** Seven slices are few.
- **The way back into the model.** We have collected the questions, but not answered them yet. The kitchen above still lives with the assumptions.

If you try it: [tell us](https://github.com/SBortz/giraflow/issues) what your agents asked.
