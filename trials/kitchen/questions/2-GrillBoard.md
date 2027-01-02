# Questions about GrillBoard

1. What should the board show if more patties were grilled than ordered? No scenario covers it.
   Assumed: the view only counts (ordered minus grilled), so the number would go below zero and the next order would use up the surplus. Whether this can happen at all is decided by the command `GrillPatties`, not here.
