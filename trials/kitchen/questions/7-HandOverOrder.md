# Questions about HandOverOrder

1. **When does the kitchen refuse to hand over an order?** The slice has only the successful case. Nothing says what happens if the order does not exist, if not all of its burgers are finished, or if it was already handed over (for example two screens, or a double click).
   Assumed: it never refuses. Every HandOverOrder produces an OrderHandedOver, a second one too. Only the page limits it, because it shows only orders that are ready. If there is a rule, it needs a scenario with the text of the refusal.
2. **Which view does the counter's page read?** `sourcedFrom` is empty, so the slice does not say where the list comes from.
   Assumed: the state has the shape of the wireframe, `{ ready: [{ order, table }] }`.
