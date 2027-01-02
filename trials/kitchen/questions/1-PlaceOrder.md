# Questions for the owner of the model

1. **Where does the name of an order come from?** `OrderPlaced` has `order: "A"`, but the command only has `table` and `burgers`, and no rule says how the name is made.
   Assumed: the kitchen names the orders in the sequence they are placed: A, B, … Z, then AA, AB, … A name is never used twice. For this the command reads all `OrderPlaced` events.
2. **Where does the table number come from?** The wireframe shows it as text in the heading, not as a field to type in, but the slice reads from no view that could supply it.
   Assumed: the guest enters it on the page, in a number field in the heading that must not be empty. The command itself does not check the table.
