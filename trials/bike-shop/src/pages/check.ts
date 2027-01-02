import type { Page } from '../kit';
export const check: Page = () => `
<h2>A new repair</h2>
<form data-command="CheckInBike">
  <label>Bike<input required name="bike"></label>
  <label>Customer<input required name="customer"></label>
  <label>What is wrong?<input required name="problem"></label>
  <label>Price<input required name="price" type="number" min="0" step=".01"></label>
  <button>Check in</button>
</form>`;
