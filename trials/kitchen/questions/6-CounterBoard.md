# Questions about CounterBoard

1. **When is an order with several burgers ready?** The only scenario has an order with one burger, and `BurgerFinished` carries only the order, not a number.
   Assumed: one `BurgerFinished` stands for one burger, and the order is ready once there are as many as `burgers` in `OrderPlaced`.

2. **May the state contain more than `ready`?** The view has to remember the table and the missing burgers of orders that are not ready yet, but the example shows only `ready`.
   Assumed: yes. These orders are in an additional field `waiting`, which is left out when there are none. The page does not show it.

3. **In which order do the ready orders appear?** No example has more than one.
   Assumed: the one that became ready first is at the top.
