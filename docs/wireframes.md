# Wireframes

An actor can show what they see. For most people that is the part of a model which they understand first.

```json
{
  "type": "actor",
  "name": "Grill",
  "tick": 50,
  "readsView": "GrillBoard",
  "sendsCommand": "GrillPatties",
  "wireframes": ["wireframes/grill-50.html"]
}
```

The files are HTML or pictures (PNG, JPG, GIF, SVG, WebP). They lie in the folder of the model: for `shop.giraflow.json`, this one is `shop.giraflow/wireframes/grill-50.html`.

![The grill in the horizontal timeline, with its wireframe](images/web-horizontal.png)

## What Belongs on It

Only what matters to this person at this moment: what they have to see to take this step, and what they do. No menu, no search, no header. They distract from the step, and nothing in the model explains them.

But in the form in which they will roughly see it later: many similar things as a list, comparing as a table, a day as a calendar.

## Filled From the Model

A wireframe shows the exact state at its place in the timeline, and what the actor does there. It takes both from the model, so nothing is written twice, and one wireframe can be used at many places.

```html
<h2>Table <span data-input="table"></span></h2>
<p data-each="next">Order <b data-show="order"></b></p>
<wired-button data-command="FinishBurger">Finished</wired-button>
```

| Attribute | |
|---|---|
| `data-show="order"` | A value from the example of the view that the actor reads. `next.0.order` leads further in. A checkbox is ticked if the value is true |
| `data-each="next"` | Once for each entry of a list. Inside, `data-show` starts at the entry, and `.` is the entry itself |
| `data-input="table"` | What the actor enters, from the example of the command |
| `data-command="FinishBurger"` | What the actor clicks to send this command. It is marked, and in the timeline in space the line to the command starts there |

Something that the view does not have gets a red dashed frame. Then the model is not complete.

There are no conditions. If something is there only sometimes, make it a list with one entry or none, and use `data-each`.

## Phone, Tablet or Desktop

A wireframe says itself what it is made for:

```html
<meta name="viewport" content="width=390">
```

390 for a phone, 768 for a tablet, 1280 for a desktop. [In space](views.md#in-space), it stands on such a device above the timeline.

## The Look of a Sketch

[wired-elements](https://wiredjs.com) come with Giraflow. They look drawn by hand, so nobody takes a sketch for a finished design:

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=768">
  <script type="module" src="/lib/wired-elements.js"></script>
</head>
<body>
  <wired-card>
    <h2>Grill</h2>
    <p>Patties to grill</p>
    <p data-show="pattiesToGrill"></p>
    <wired-button data-command="GrillPatties">Grilled: <span data-input="count"></span></wired-button>
  </wired-card>
</body>
</html>
```

You can change a wireframe in Giraflow, too: switch from **Preview** to **Code** next to it.

## Closed

A wireframe knows the values of your model. So no scripts of its own run in it, and nothing is loaded from other addresses, neither fonts nor pictures. Pictures and a style sheet can lie next to the wireframe. More about this in [Your data stays with you](privacy.md).
