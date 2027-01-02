const escape = (value: unknown): string =>
  String(value).replace(/[&<>"']/g, character => `&#${character.charCodeAt(0)};`);

/** The counter: every order that is ready, to be handed over */
export const page = (view: any): string => `
<h2>Ready</h2>
${view.ready.map((ready: { order: string; table: number }) => `
<section>
  <h3>Order ${escape(ready.order)}</h3>
  <p>Table ${escape(ready.table)}</p>
  <form data-command="HandOverOrder">
    <input type="hidden" name="order" value="${escape(ready.order)}">
    <button>Handed over</button>
  </form>
</section>`).join('')}`;
