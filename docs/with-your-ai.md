# Working With Your AI

You talk about your system. Your AI writes the model, and you see at once whether you were understood.

Any AI will do that can change files on your computer: in the terminal, in your editor or as an app. Giraflow itself has no AI in it, needs no account and no key. How to begin is in [Getting started](getting-started.md).

## A Conversation

It does not need a specification. Begin with the first thing that happens:

> **You:** A guest orders burgers at the table.
>
> **You:** The grill has to know how many patties it needs.
>
> **You:** Then the counter hands the order over.
>
> **You:** How does the guest know that the burger is ready?

After each sentence there is something new in the timeline: a person, what they see, what they do, and what has happened then. The last question is a good one, because it finds a gap.

What helps:

- **One step at a time.** One person, one screen, one action. You can check that much at a glance.
- **Real examples.** "Table 2 orders one burger" says more than "an order with items". The values go through the whole model, so mistakes show.
- **Ask what happens otherwise.** What if it is sold out? What if two do it at the same moment? The answers become [scenarios](scenarios.md).
- **Ask for chapters** when it gets long. Then everybody finds their way, and you can talk about "the part with the payment".
- **Say what is wrong** in the words of your work. You need not know the format.

## While It Writes

What is new or changed lights up, and the timeline goes there. A small list says what it was. Switch off **Follow** there if you want to stay where you are. If you are reading something, you are not taken away from it.

## What Your AI Gets to Know

An AI does not see the browser. So Giraflow writes into a file next to the model what does not fit and what is still missing, after every change: a command that nobody sends, a wireframe that shows something the view does not have, a view without example values. It also asks [where something comes from](information-completeness.md). The instructions tell the AI to read it after each step. More about this in [Checks and feedback](checks.md).

## The Instructions

[`giraflow-ai-instructions.md`](giraflow-ai-instructions.md) tells an AI how to work with you: small steps, a wireframe for every actor, example values from the beginning, one question after each step, and no code until you want it. It is a plain text, so you can change your copy, for example to name the [stack](stacks.md) of your company.

With the installed version, `giraflow copy-ai-instructions` puts it into the current folder. For the browser version, the sentence that you copy contains its address.

When the model is finished, the same instructions tell your AI how to build it: [Building it with your AI](building.md).

## If There Is a Model Already

Open its folder and say what should change. The instructions ask the AI to keep names, order and look, and to change only what is needed.

If you have changed something in the JSON view that is not saved yet, and your AI changes the file too, Giraflow asks which of the two counts.
