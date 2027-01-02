import type { Page } from '../kit';
import { text } from './text';
export const question: Page = ({ PriceQuestion: q }) =>
  q.reason
    ? `
<h2>${text(q.bike)}</h2>
<p>${text(q.reason)}</p>
<p class="sum">${q.price} + ${q.extra}</p>
<small>New total</small><strong>${q.total}</strong>
<form data-command="AcceptExtraCost">
 <input type="hidden" name="repair" value="${text(q.repair)}">
 <button>Yes, do it</button>
</form>`
    : '<p>Waiting for an estimate</p>';
