import type { Data, Page } from '../kit';
import { text } from './text';
export const finish: Page = ({ Workbench }) => `
<h2>Waiting</h2>
${
  Workbench.waiting
    .map(
      (r: Data) => `
<form data-command="FinishRepair">
 <input type="hidden" name="repair" value="${text(r.repair)}">
 <p><small>${text(r.repair)} · ${text(r.customer)}</small><br><b>${text(r.bike)}</b><br>${text(r.problem)}</p>
 <button>Finished</button>
</form>`,
    )
    .join('') || '<p>No bikes waiting</p>'
}`;
