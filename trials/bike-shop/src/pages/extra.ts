import type { Data, Page } from '../kit';
import { text } from './text';
export const extra: Page = ({ Workbench }) => `
<h2>Waiting</h2>
${
  Workbench.waiting
    .map(
      (r: Data) => `
<form data-command="ReportExtraCost">
 <input name="repair" type="hidden" value="${text(r.repair)}">
 <p><small>${text(r.repair)} · ${text(r.customer)}</small><br><b>${text(r.bike)}</b><br>${text(r.problem)}</p>
 <h3>It costs more</h3>
 <label>Why?<input required name="reason"></label>
 <label>How much more?<input required type="number" min=".01" step=".01" name="extra"></label>
 <button>Ask the customer</button>
</form>`,
    )
    .join('') || '<p>No bikes waiting</p>'
}`;
