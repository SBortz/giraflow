<script lang="ts">
  import { modelStore } from "../../stores/model.svelte";
  import Legend from "../shared/Legend.svelte";

  const scenarios = `"specifications": [
  {
    "type": "command",
    "name": "GrillPatties",
    "scenarios": [
      {
        "name": "Not more patties than were ordered",
        "steps": [
          { "type": "events-only", "events": [{ "event": "OrderPlaced", "data": { "burgers": 2 } }] },
          { "type": "command", "when": { "count": 2 }, "produces": [{ "event": "PattiesGrilled", "data": { "count": 2 } }] },
          { "type": "command", "when": { "count": 1 }, "fails": "Nothing to grill" }
        ]
      }
    ]
  },
  {
    "type": "state",
    "name": "GrillBoard",
    "scenarios": [
      {
        "name": "Counts what is left to grill",
        "initialState": { "pattiesToGrill": 0 },
        "steps": [
          { "given": { "event": "OrderPlaced", "data": { "burgers": 2 } }, "then": { "pattiesToGrill": 2 } },
          { "given": { "event": "PattiesGrilled", "data": { "count": 2 } }, "then": { "pattiesToGrill": 0 } }
        ]
      }
    ]
  }
]`;
</script>

<div class="howto-container">
  <h1>How to use Giraflow</h1>
  <p class="intro">
    Giraflow is a file format for Event Modeling. Follow these steps to create and visualize your own event models.
  </p>

  <div class="legend">
    <Legend />
  </div>
  <p class="intro">
    An actor reads a view and sends a command. The command leads to events, and events change the views. So it goes on.
  </p>

  <div class="steps">
    <div class="step">
      <div class="step-number">1</div>
      <div class="step-content">
        <h2>Get the Schema & AI Instructions</h2>
        <p>
          With the line <code>$schema</code> from the next step, editors like VS Code and IntelliJ complete and
          check what you write. To work without the internet, download the file and refer to it instead.
        </p>
        <p>
          The AI Instructions guide helps you understand how to design event models effectively
          and can be used as context when working with AI assistants.
        </p>
        <div class="download-buttons">
          <a
            href="/giraflow.schema.json"
            class="download-button"
            download="giraflow.schema.json"
          >
            Download Schema
          </a>
          <a
            href="/giraflow-ai-instructions.md"
            class="download-button download-button-secondary"
            download="giraflow-ai-instructions.md"
          >
            Download AI Instructions
          </a>
        </div>
      </div>
    </div>

    <div class="step">
      <div class="step-number">2</div>
      <div class="step-content">
        <h2>Create a Giraflow</h2>
        <p>
          Write your event model by hand or use AI to generate a scenario.
          Start with a simple happy path that describes a complete user journey.
        </p>
        <div class="tip">
          <strong>Tip:</strong> Ask an AI assistant to generate a Giraflow for your use case.
          Provide the schema and describe your domain.
        </div>
        <pre class="code-example">{`{
  "$schema": "https://www.giraflow.dev/giraflow.schema.json",
  "name": "My Application",
  "description": "Event model for my app",
  "timeline": [
    { "type": "event", "name": "UserRegistered", "tick": 10 }
  ]
}`}</pre>
      </div>
    </div>

    <div class="step">
      <div class="step-number">3</div>
      <div class="step-content">
        <h2>Paste Your JSON</h2>
        <p>
          Switch to the <button class="inline-link" onclick={() => modelStore.setView('editor')}>JSON tab</button> and paste your JSON.
          The model will be validated and visualized automatically.
        </p>
        <div class="tip">
          <strong>Tip:</strong> Use the example dropdown to explore existing models and understand the structure.
        </div>
      </div>
    </div>

    <div class="step">
      <div class="step-number">4</div>
      <div class="step-content">
        <h2>Create Wireframes</h2>
        <p>
          Add wireframe references to your actors. Wireframes are simple HTML files. For
          <code>shop.giraflow.json</code>, the one below is
          <code>shop.giraflow/wireframes/user-20.html</code>. They get rendered
          as a live preview and can be edited directly in the viewer.
        </p>
        <pre class="code-example">{`{
  "type": "actor",
  "name": "User",
  "tick": 20,
  "readsView": "ProductList",
  "sendsCommand": "AddToCart",
  "wireframes": ["wireframes/user-20.html"]
}`}</pre>
        <p>
          The <a href="https://github.com/rough-stuff/wired-elements" target="_blank" rel="noopener noreferrer">wired-elements</a> library
          is included by default, giving you hand-drawn style UI components:
        </p>
        <pre class="code-example">{`<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=390">
  <script type="module" src="/lib/wired-elements.js"><\/script>
</head>
<body>
  <wired-card>
    <h2>Add to Cart</h2>
    <p data-each="products">
      <b data-show="name"></b>
      <wired-button data-command="AddToCart">Add</wired-button>
    </p>
  </wired-card>
</body>
</html>`}</pre>
        <p>
          The viewport says what it is made for: 390 for a phone, 768 for a tablet, 1280 for a desktop. The timeline in
          space (3D) shows it on such a device.
        </p>
        <p>
          It shows the exact state at its place in the timeline: <code>data-show</code> takes a value from the example
          of the view, <code>data-each</code> repeats something for each entry of a list, and <code>data-input</code>
          takes what somebody enters from the command. <code>data-command</code> marks what sends the command, and in
          3D the line starts there. So one wireframe can be used at many places.
        </p>
        <div class="tip">
          <strong>Tip:</strong> You can also use PNG, JPG, or SVG images as wireframes for quick sketches.
          Or ask an AI to generate HTML wireframes based on your scenario description.
        </div>
      </div>
    </div>

    <div class="step">
      <div class="step-number">5</div>
      <div class="step-content">
        <h2>Add More Scenarios</h2>
        <p>
          Extend your model with edge cases, error flows, and alternative paths.
          Use <code>specifications</code> next to <code>timeline</code> to say what a command does and how a
          view reacts:
        </p>
        <pre class="code-example">{scenarios}</pre>
        <p>
          A command has steps with what happened before (<code>events-only</code>), and then <code>when</code> with
          either <code>produces</code> or <code>fails</code>. A view has an event in <code>given</code> and the state
          after it in <code>then</code>.
        </p>
        <div class="tip">
          <strong>Tip:</strong> Think about what could go wrong. Add scenarios for validation errors,
          permission denied, not found, and other failure cases.
        </div>
      </div>
    </div>

    <div class="step">
      <div class="step-number">6</div>
      <div class="step-content">
        <h2>Validate Everything</h2>
        <p>
          Review your complete model using the different views:
        </p>
        <ul>
          <li><strong>Timeline:</strong> See the chronological flow of events</li>
          <li><strong>Slices & Scenarios:</strong> View vertical slices and their specifications</li>
          <li><strong>Info:</strong> Get an overview of all elements in your model</li>
        </ul>
        <p>
          The timeline marks, and the <button class="inline-link" onclick={() => modelStore.setView('editor')}>JSON</button> view lists, hints
          about names that do not exist, commands without an event or a sender, events without an origin, and results before
          their command. The <a href="https://giraflow.dev/docs/information-completeness" target="_blank" rel="noopener">Information
          Completeness Check</a> asks where something comes from and who needs it. In the terminal: <code>giraflow view model.giraflow.json --validate</code>
        </p>
      </div>
    </div>

    <div class="step">
      <div class="step-number">7</div>
      <div class="step-content">
        <h2>POC Implementation</h2>
        <p>
          Use your validated model as a specification for implementation.
          The structured format makes it easy to hand off to developers or AI coding assistants.
        </p>
        <div class="tip">
          <strong>Tip:</strong> Use the download button in the navigation bar to export your
          Giraflow as a ZIP file. It includes the model JSON, generated slices, wireframes, and
          the schema file - everything a developer or AI coding assistant needs to implement your design.
        </div>
      </div>
    </div>
  </div>
</div>

<style>
  .howto-container {
    padding: 2rem;
    max-width: 800px;
    margin: 0 auto;
  }

  h1 {
    font-size: 1.75rem;
    font-weight: 600;
    color: var(--text-primary);
    margin-bottom: 0.5rem;
  }

  .intro {
    font-size: 1rem;
    color: var(--text-secondary);
    margin-bottom: 2rem;
    line-height: 1.6;
  }

  .steps {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .step {
    display: flex;
    gap: 1.25rem;
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    padding: 1.5rem;
    box-shadow: var(--shadow-card);
  }

  .step-number {
    flex-shrink: 0;
    width: 2.5rem;
    height: 2.5rem;
    background: var(--text-command);
    color: white;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 600;
    font-size: 1.125rem;
  }

  .step-content {
    flex: 1;
    min-width: 0;
  }

  .step-content h2 {
    font-size: 1.125rem;
    font-weight: 600;
    color: var(--text-primary);
    margin-bottom: 0.5rem;
  }

  .step-content p {
    font-size: 0.9rem;
    color: var(--text-secondary);
    line-height: 1.6;
    margin-bottom: 0.75rem;
  }

  .step-content ul {
    font-size: 0.9rem;
    color: var(--text-secondary);
    line-height: 1.6;
    margin: 0.75rem 0;
    padding-left: 1.25rem;
  }

  .step-content li {
    margin-bottom: 0.25rem;
  }

  .download-buttons {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .download-button {
    display: inline-block;
    background: var(--text-command);
    color: white;
    padding: 0.5rem 1rem;
    border-radius: 0.375rem;
    text-decoration: none;
    font-size: 0.875rem;
    font-weight: 500;
    transition: opacity 0.15s;
  }

  .download-button:hover {
    opacity: 0.9;
  }

  .download-button-secondary {
    background: var(--bg-secondary);
    color: var(--text-primary);
    border: 1px solid var(--border);
  }

  .download-button-secondary:hover {
    background: var(--bg-card);
  }

  .inline-link {
    background: none;
    border: none;
    color: var(--text-command);
    cursor: pointer;
    font-size: inherit;
    font-family: inherit;
    padding: 0;
    text-decoration: underline;
  }

  .inline-link:hover {
    opacity: 0.8;
  }

  .tip {
    background: color-mix(in srgb, var(--color-command) 8%, var(--bg-card));
    padding: 0.75rem 1rem;
    font-size: 0.85rem;
    color: var(--text-secondary);
    border-radius: 0.375rem;
    margin: 0.75rem 0;
  }

  .tip strong {
    color: var(--text-primary);
  }

  .code-example {
    background: var(--bg-primary);
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    padding: 1rem;
    font-family: var(--font-mono);
    font-size: 0.8rem;
    overflow-x: auto;
    margin: 0.75rem 0;
    color: var(--text-primary);
  }

  code {
    background: var(--bg-secondary);
    padding: 0.125rem 0.375rem;
    border-radius: 0.25rem;
    font-family: var(--font-mono);
    font-size: 0.85em;
  }
</style>
