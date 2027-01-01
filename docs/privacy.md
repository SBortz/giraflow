# Your Data Stays With You

A model often says more about a company than its website. So Giraflow keeps it on your computer.

## In the Browser

The page at giraflow.dev/app is loaded once, like every web page. After that, it works alone:

- **It reads and writes your files itself**, in the browser. There is no account and no sign-in, and behind the address of the page are only files, nothing that could receive yours.
- **It is not allowed to connect to anywhere else** than to its own address. The page comes with a rule (a [Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP)) that the browser enforces, whatever the page would like to do.
- **It works on without the network.** Switch it off after loading, and try it.
- **You choose one folder.** The browser asks you, and Giraflow sees nothing outside of it.

You can check this yourself: open the developer tools of your browser and look at the network while you work.

A model that is [embedded in another page](embedding.md) is a different case: it is on the web already, and the page for it may read it from there. It sends nothing either, and it cannot see what you have open at giraflow.dev/app.

## Installed

The installed version runs on your computer and answers only this computer. It loads nothing from elsewhere, the fonts come with it. Only with `--host` can others in your network reach it, and then they can change the models in this folder too.

## Wireframes

A wireframe is a web page, and it knows the values of your model. So it is closed: scripts of its own do not run, and it can neither load something from other addresses nor send something there. That also holds for a model that you got from somebody else.

## Your AI

What your AI sends to its maker is up to that AI. Giraflow has nothing to do with it and does not know which one you use. An AI that runs on your own computer works just as well, it only has to be able to change files.

If something must not leave the house, use invented values in the examples. A model does not need real customers.

## The Source

Giraflow is free and open: [github.com/SBortz/giraflow](https://github.com/SBortz/giraflow), under the MIT license.
