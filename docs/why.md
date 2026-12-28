# Why a File, and Why This One

Modeling the flow of information is a good way to design software. But where does the model live?

Many tools keep it on their own platform. It cannot be compared, branched or reviewed like code, and it is gone when the tool is. A picture has the same problem: nobody can say what has changed since last week.

So a Giraflow model is a plain text file next to your code:

- Git keeps its history, and a pull request shows what changes.
- You can read it and correct it with any text editor.
- Other tools can read it too, and so can an AI.

## What the Format Follows

**A model is never finished.** You find out how a system works while you describe it. So an incomplete model can be saved, shown and shared.

**Checking is up to the tools.** The format stays small. What does not fit together, [Giraflow says](checks.md), but it does not forbid it.

**No slices in the file.** How the work is cut into parts is a question of the implementation. Besides, [they follow from the model](to-code.md#slices).

**People come first.** The file tells in the order of time what happens. Whoever opens it should be able to read it from top to bottom.

## What Is Still Open

If an element is there several times with different details, both are kept, and nothing says which one is right. If you have an idea or a wish, [write it down on GitHub](https://github.com/SBortz/giraflow/issues).
