# Questions about FinishBurger

1. **When does the kitchen say no?** The specification has only the good case. May a burger be finished if the order does not exist, if no grilled patty is left, or if the order is already finished? Assumed: nothing is refused, `BurgerFinished` is always recorded. Pressing "Finished" twice therefore records it twice.
2. **What does "Finished" mean for an order with several burgers?** The command and `BurgerFinished` carry only the order, and the example has one burger. Is it one click per burger, or one for the whole order? Assumed: one command records one `BurgerFinished`; nothing is counted.
3. **Which view does the Assembly page show?** The wireframe uses `pattiesReady` and `next` (with `order` and `table`), but the specification of this slice names no view (`sourcedFrom` is empty). Assumed: the page gets a view with exactly these fields. `next` may be a list, a single order or empty.
