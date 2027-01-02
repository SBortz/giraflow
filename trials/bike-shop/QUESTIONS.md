# Implementation decisions

- Which stack and storage? Use the Giraflow TypeScript starter and BoundlessDB in memory. Reloading starts a fresh session.
- Where does it happen? The owner checks in a bike at the left counter. The mechanic uses a stand and tablet in the middle. The customer checks a phone in the waiting area.
- What is simulated? One shared browser session represents the three devices. The film controls time and physical work. No external messages, payments, accounts or scheduler are specified.
- What is still open? No feedback.md was supplied. Only FinishRepair has explicit scenarios. Keep the agreed JSON unchanged and treat the following choices as provisional.
- Who assigns repair numbers? Count check-ins from R-1, never recycling finished numbers.
- What prices are allowed? Use nonnegative amounts, positive extras, two decimal places and no currency symbol. Require nonblank descriptions.
- How can Workbench know the work approved? The supplied sources omit the reason. In the app copy only, include ExtraCostReported and align both Workbench source lists. Use “new brakes” for the modeled reason and append other reasons verbatim after approval. No payloads or examples changed.
- How many quotes per job? One. Allow completion without a quote, block it while awaiting consent, and reject stale, duplicate or unknown actions. No decline or cancellation command is modeled.
- How does the customer find a job? The film follows one repair. Provide a separate hands-on shop page with simultaneous stations and a repair selector simulating the customer's link. Show In progress until Ready.
