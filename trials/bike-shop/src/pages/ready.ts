import type { Page } from '../kit';
import { text } from './text';
export const ready: Page = ({ RepairStatus: r }) => `
<h2>${text(r.bike)}</h2>
<strong>${text(r.status)}</strong>
<p>Price: <b>${r.price}</b></p>`;
