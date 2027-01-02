# Questions for the owner of the model

1. **What does one entry in `next` stand for when an order has several burgers?** The only example has one burger, and the view has no field for a number of burgers. Assumed: one entry is one burger. An order with 3 burgers is listed three times, and each has its own "Finished" button.
2. **What does `BurgerFinished` change on this board?** It is a source of the view, but no scenario shows it. Assumed: it stands for one burger, not for the whole order. It removes one entry of this order from `next` and uses up one patty (`pattiesReady` minus 1).
3. **Does `next` also show burgers for which no patty is ready yet?** No scenario shows more burgers than patties. Assumed: yes, `next` lists all unfinished burgers, in the sequence in which the orders were placed.
