# Information Completeness Check

Whatever somebody sees or sends must have come from somewhere. And whatever somebody enters should be needed by somebody. Giraflow follows this through your model and asks where it does not add up.

## An Example

A bike repair costs more than expected, and the customer is asked on their phone. They tap "Yes, do it":

![The customer sees the bike, the reason and the price. The command that they send carries the repair R-1](images/web-completeness.png)

The command says: yes, for the repair `R-1`. But how does the phone know that it is `R-1`? The view does not say it, and the customer has not entered it. So Giraflow asks:

```
AcceptExtraCost @50: How does Customer know "repair"?
Nobody enters it, and no view that Customer reads shows it
```

The answer here: `"repair": "R-1"` belongs into the view `PriceQuestion`, too. Then the question is gone.

The file fits the format in both cases. Without the check, somebody would find this gap only while programming, when a "yes" arrives and nobody knows for which repair.

## Where Something May Come From

| | |
|---|---|
| **A view** | From its events that have happened until then |
| **An event** | From its command, or from an earlier event |
| **A command** | From a view that the actor reads, or from an input on their [wireframe](wireframes.md#filled-from-the-model) |

A field is explained if its name or its value is there. You do not have to connect any fields: the [example values](format.md) are enough, because they tell one story.

In the other direction, Giraflow looks for whatever somebody enters and no view ever shows: *Who needs "customer"?*

## How to Answer

They are questions, not mistakes. There are three answers:

- **Something is missing.** Add the field to the event, the view or the wireframe. Or ask the people who know: this is how forgotten steps are found.
- **It is calculated.** Write a [scenario](scenarios.md) that shows how. That answers the question for views and events.
- **It is clear for another reason.** Say it in the `note` of the element and name the field: `"note": "The total is the price and the extra cost"`

The last two also help whoever builds it.

## When It Keeps Quiet

- New ids and times: `orderId`, `createdAt`
- Elements without example values, and wireframes that are not connected with the model. There, nobody can know it yet
- A field that is explained at another place of the same element

## What It Cannot See

It is a fixed set of rules without an AI, so the same model always gets the same questions. It does not calculate: whether 60 and 45 are 105 is up to you. And if the same value is there by chance, it takes the field as explained. It rather misses something than asks too much.

## Where You See It

In [the timeline](views.md#timeline), a red wavy line is under the field, as under a word that is spelled wrong. Click the card, and the question stands in its details. **To check** above the timeline lists all of them, and a click leads to the card.

The same questions are in `feedback.md` [for your AI](checks.md#feedbackmd), in the [JSON](views.md#json) view, and in the terminal:

```bash
giraflow view shop.giraflow.json -v table --validate
```
