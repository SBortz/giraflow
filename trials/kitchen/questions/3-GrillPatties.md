# Questions about GrillPatties

1. **What does the kitchen say if the cook reports more patties than are left, but some are left?** (2 ordered, none grilled, count 3.) The scenario "Not more patties than were ordered" only shows the case where none are left. Assumed: it is refused as a whole, with the same message, "Nothing to grill".
2. **What about a count of 0 or less?** The specification does not say. Assumed: refused with "Nothing to grill", because a negative count would add patties to grill.
3. **Does the cook type the count, or is it only shown on the button?** The wireframe has it as an input inside of the button. Assumed: a number field next to the button, filled with all patties to grill, which the cook can change.
4. **Which view feeds the page?** The slice names none (`sourcedFrom` is empty), but the wireframe shows `pattiesToGrill`. Assumed: the page gets a view with the field `pattiesToGrill`, a number.
