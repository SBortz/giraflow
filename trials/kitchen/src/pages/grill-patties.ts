/** The page of the grill: how many patties to grill, and how many were grilled just now */
export const page = (view: any): string => `
<h2>Grill</h2>
<p>Patties to grill</p>
<p class="number">${view.pattiesToGrill}</p>
<form data-command="GrillPatties">
  <label>Grilled: <input type="number" name="count" value="${view.pattiesToGrill}" required></label>
  <button>Grilled</button>
</form>`;
