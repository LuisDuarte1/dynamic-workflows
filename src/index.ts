export { DynamicWorkflow } from './workflow';

export default {
	async fetch(request, env, ctx): Promise<Response> {
		const url = new URL(request.url);

		if (url.pathname === '/api/run' && request.method === 'POST') {
			try {
				const { script } = (await request.json()) as { script: string };

				if (!script || typeof script !== 'string') {
					return Response.json({ error: 'script is required' }, { status: 400 });
				}

				const instance = await env.WORKFLOW.create({
					params: { script },
				});

				return Response.json({
					instanceId: instance.id,
					status: await instance.status(),
				});
			} catch (error) {
				return Response.json(
					{ error: error instanceof Error ? error.message : String(error) },
					{ status: 500 }
				);
			}
		}

		if (url.pathname === '/api/status') {
			const instanceId = url.searchParams.get('instanceId');
			if (!instanceId) {
				return Response.json({ error: 'instanceId query param is required' }, { status: 400 });
			}

			try {
				const instance = await env.WORKFLOW.get(instanceId);
				return Response.json(await instance.status());
			} catch (error) {
				return Response.json(
					{ error: error instanceof Error ? error.message : String(error) },
					{ status: 500 }
				);
			}
		}

		return new Response('Not Found', { status: 404 });
	},
} satisfies ExportedHandler<Env>;
