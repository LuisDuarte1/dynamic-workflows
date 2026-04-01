import {
	WorkflowEntrypoint,
	type WorkflowStep,
	type WorkflowEvent,
} from 'cloudflare:workers';

type Params = {
	script: string;
};

export class DynamicWorkflow extends WorkflowEntrypoint<Env, Params> {
	async run(event: WorkflowEvent<Params>, step: WorkflowStep) {
		const { script } = event.payload;

		const worker = this.env.LOADER.get(`dyn-wf-${event.instanceId}`, async () => ({
			mainModule: 'index.js',
			modules: { 'index.js': script },
			compatibilityDate: '2025-09-27',
			compatibilityFlags: ['nodejs_compat'],
		}));

		const entrypoint = worker.getEntrypoint() as unknown as {
			run(event: Record<string, unknown>, step: WorkflowStep): Promise<unknown>;
		};
		const result = await entrypoint.run({}, step);

		return result;
	}
}
