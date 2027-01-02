const escape = (value: unknown): string =>
  String(value ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const card = (next: any): string => `
  <article>
    <h3>Order ${escape(next.order)}</h3>
    <p>Table ${escape(next.table)}</p>
    <form data-command="FinishBurger">
      <input type="hidden" name="order" value="${escape(next.order)}">
      <button>Finished</button>
    </form>
  </article>`;

/** Assembly: what is next, and how many patties are ready. `next` may be a list, a single order or nothing */
export const page = (view: any): string => `
<section>
  <h2>Assembly</h2>
  <p>Patties ready: <b>${escape(view.pattiesReady)}</b></p>${[view.next ?? []].flat().map(card).join('')}
</section>`;
