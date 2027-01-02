# Building It With Your AI

The model is finished, and everybody agrees with it. Now it shall become software. Giraflow does not do that, and does not want to: your AI builds, and [the instructions](giraflow-ai-instructions.md) tell it how. This page is for you. It says what matters, and what we have learned when we tried it ourselves.

![A small restaurant in 3D, with a guest at a table, a cook, an assembler and somebody at the counter. Their real screens hang above them. Below it is the timeline of the model, at the same step](images/building-everybody.jpg)

*This kitchen was built from [a model with 17 steps](https://giraflow.dev/app), by seven agents for the software and two for the place. The timeline below is Giraflow. **[Watch it work](https://giraflow.dev/landing/trial-kitchen/index.html)**, or [read the code](https://github.com/SBortz/giraflow/tree/main/trials/kitchen).*

## What Matters

1. **Begin in the browser.** Before anybody thinks about servers, everything runs simulated in the browser, with [BoundlessDB](https://boundlessdb.dev) as its memory. Nothing to set up, and you see within a short time whether it is what you meant. It can move later: [Stacks](stacks.md).
2. **Settle five things first:** what to build it with, what the place looks like where it is used, what is simulated, what is still open in the model, and how many agents build at the same time. Your AI makes a suggestion for each, so a "yes" is enough.
3. **One slice, one agent.** A [slice](to-code.md#slices) is one command or one view. Each goes to a new agent that sees only its own part of the model. It cannot copy from the others, so it has to follow the model. Another one checks it, and that goes back and forth until nothing relevant is found any more.
4. **Questions, not guesses.** What the model does not say comes back to you. Answer it in the model, best as a [scenario](scenarios.md), and not only in the chat. Otherwise the next one asks again.
5. **Watch it at work.** The first version shows the place where the software is used. The timeline of your model plays it like a film, and you follow one person after the other and see their real screens.
6. **One last check, by somebody who has built none of it.** What is missing, what is different, and what is there that nobody has asked for?

## Begin With the Starter Kit

You do not have to wait for the first slice to see something. With one command, every model becomes a film of the software in use:

```bash
npx giraflow copy-starter shop.giraflow.json app
cd app && npm install && npm run dev
```

At first, it plays the wireframes with the example values, in a plain room. Then your AI builds one slice after the other, and the screens become real in front of your eyes. At the top it says how many are finished. Ask your AI to open it for you right at the beginning.

The kit keeps what is the same everywhere: the timeline as the control, the people, the camera, the screens that come to the front. What your AI makes is the software itself, and the place where it is used.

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

![Somebody assembles a burger. Their screen has come to the front. Below, the timeline of the model shows the same step](images/building-follow.jpg)

The place plays the model like a film: the same steps, the same values, each done by the person who does it in the model. They look at their real screen, and press the real button. Giraflow is below it as the control. Click a chapter or a card, and everybody is where they have to be at this step.

You can follow one person, and bring their screen to the front. Or you look at all screens at once, and see how one tap changes the others:

![All four screens next to each other, above the same timeline: the phone of the guest, the grill, the assembly and the counter](images/building-screens.jpg)

Here somebody sees at once what is easily overlooked in a diagram. The guest has ordered, sits there, and waits. **How do they know that their food is coming?** The model does not say anything about it.

It took three attempts. The first place was pretty, but the screens in it were tiny, so you saw people running around, and not the software. In the second one, everything could be read, but there was too much of it at the same time. Only when the timeline of the model became the control, everything else could go.

## Does Another AI Make the Same?

We wanted to know whether this only works for us. So we gave another AI, from another company, a model that it had never seen: a bike repair shop with three people. It got the instructions and the starter kit, and nobody helped it.

![A bike repair shop in 3D. A mechanic stands at a blue bicycle on a repair stand, the owner behind the counter, the customer at the pickup. Below is the timeline of the model](images/building-bike-shop.jpg)

*Finished after eight and a half minutes. [Watch it work](https://giraflow.dev/landing/trial-bike-shop/index.html), or [read the code](https://github.com/SBortz/giraflow/tree/main/trials/bike-shop).*

All rules of the model hold, also the one that a bike is not finished as long as the customer has not agreed to the price. It wrote down what the model leaves open, for example who assigns the number of a repair. And it found a mistake that we had overlooked: the list of the mechanic shows "new brakes", but the model did not say where that comes from.

It had thought of the workshop by itself, with the tools on the wall, and the bicycle that goes from the counter to the stand and to the pickup.

## What We Do Not Know Yet

- **How it is with a large model.** Seven slices are few.
- **Whether the loop of building and checking pays off.** It has helped us in another project. In both trials here, there was only one check, or none by somebody else.
- **The way back into the model.** We have collected the questions, but not answered them yet. Both applications still live with the assumptions.

If you try it: [tell us](https://github.com/SBortz/giraflow/issues) what your agents asked.
