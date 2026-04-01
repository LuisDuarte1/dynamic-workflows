# Dynamic Workflows

Run arbitrary workflow code at runtime by combining [Cloudflare Workflows](https://developers.cloudflare.com/workflows/) with [Dynamic Workers](https://developers.cloudflare.com/dynamic-workers/).

A single host workflow (`DynamicWorkflow`) acts as a loader -- it accepts a script string, spins up an isolated Dynamic Worker, and delegates execution to it with the real `WorkflowStep` object passed via RPC.

## How it works

The host workflow never contains business logic. It exists only to load and run user-provided code:

1. The frontend `POST`s a script to `/api/run`.
2. The Worker creates a new Workflow instance with the script as its payload.
3. `DynamicWorkflow.run()` loads the script into a sandboxed Dynamic Worker via the `LOADER` binding.
4. It calls `run(event, step)` on the dynamic worker's entrypoint -- matching the standard `WorkflowEntrypoint.run(event, step)` signature, with an empty event object.
5. The dynamic code calls `step.do()`, `step.sleep()`, etc. These RPC back to the real Workflows engine, so every step is durable and retryable.

```
Browser
  │
  ├─ POST /api/run { script }
  │    └─► Worker ──► env.WORKFLOW.create({ params: { script } })
  │                      └─► DynamicWorkflow.run(event, step)
  │                             └─► env.LOADER.get(id, () => ({ modules: { "index.js": script } }))
  │                                    └─► dynamicWorker.run({}, step)
  │                                           ├─ step.do("name", callback)   ── durable ──►
  │                                           ├─ step.sleep("name", duration) ── durable ──►
  │                                           └─ return result
  │
  └─ GET /api/status?instanceId=...
       └─► Worker ──► env.WORKFLOW.get(id).status()
```

## Writing dynamic scripts

Scripts must export a default class extending `WorkerEntrypoint` with a `run(event, step)` method:

```js
import { WorkerEntrypoint } from 'cloudflare:workers';

export default class extends WorkerEntrypoint {
  async run(event, step) {
    const greeting = await step.do('say-hello', async () => {
      return { message: 'Hello from a dynamic workflow!' };
    });

    await step.sleep('pause', '5 seconds');

    const result = await step.do('compute', async () => {
      return {
        ...greeting,
        timestamp: Date.now(),
        computed: 42,
      };
    });

    return result;
  }
}
```

The `step` object is the real `WorkflowStep` from the Workflows runtime. You can use `step.do()`, `step.sleep()`, `step.sleepUntil()`, and `step.waitForEvent()` exactly as you would in a normal workflow.

## Project structure

```
src/
  index.ts        Fetch handler -- API routes + re-exports DynamicWorkflow
  workflow.ts     DynamicWorkflow -- loads script via LOADER, delegates to dynamic worker
public/
  index.html      Frontend -- code editor, run button, status polling
wrangler.jsonc    Bindings: worker_loaders (LOADER), workflows (WORKFLOW)
```

## Prerequisites

- Node.js >= 18
- [pnpm](https://pnpm.io/) (or npm/yarn)
- A Cloudflare account with Workers paid plan (Workflows requires it)

## Local development

```sh
pnpm install
pnpm dev
```

Open `http://localhost:8787` in your browser. Write a script in the editor and click **Run Workflow**.

## Deploy

```sh
pnpm deploy
```

This runs `wrangler deploy`, which publishes the Worker, registers the `dynamic-workflow` Workflow, and uploads the static assets.

## API

### `POST /api/run`

Create a new workflow instance.

**Request body:**

```json
{ "script": "import { WorkerEntrypoint } from 'cloudflare:workers'; ..." }
```

**Response:**

```json
{
  "instanceId": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
  "status": { "status": "running", "output": null }
}
```

### `GET /api/status?instanceId=<id>`

Poll a workflow instance for its current status.

**Response:**

```json
{
  "status": "complete",
  "output": { "message": "Hello from a dynamic workflow!", "timestamp": 1712000000000, "computed": 42 }
}
```

Possible `status` values: `queued`, `running`, `paused`, `waiting`, `complete`, `errored`, `terminated`.
