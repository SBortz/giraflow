/** The page of the guest */
export const page = (_view: any): string => `
<form data-command="PlaceOrder">
  <h2><label>Table <input type="number" name="table" required></label></h2>
  <p><label for="burgers">How many burgers?</label></p>
  <p><input type="number" id="burgers" name="burgers"></p>
  <button>Order</button>
</form>`;
