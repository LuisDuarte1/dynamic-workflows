import { env, createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';
import worker from '../src';

describe('Dynamic Workflows API', () => {
	it('returns 404 for unknown routes', async () => {
		const request = new Request<unknown, IncomingRequestCfProperties>('http://example.com/unknown');
		const ctx = createExecutionContext();
		const response = await worker.fetch(request, env, ctx);
		await waitOnExecutionContext(ctx);
		expect(response.status).toBe(404);
	});

	it('POST /api/run requires a script', async () => {
		const request = new Request<unknown, IncomingRequestCfProperties>('http://example.com/api/run', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({}),
		});
		const ctx = createExecutionContext();
		const response = await worker.fetch(request, env, ctx);
		await waitOnExecutionContext(ctx);
		expect(response.status).toBe(400);
		const data = (await response.json()) as { error: string };
		expect(data.error).toBe('script is required');
	});

	it('GET /api/status requires instanceId', async () => {
		const request = new Request<unknown, IncomingRequestCfProperties>('http://example.com/api/status');
		const ctx = createExecutionContext();
		const response = await worker.fetch(request, env, ctx);
		await waitOnExecutionContext(ctx);
		expect(response.status).toBe(400);
		const data = (await response.json()) as { error: string };
		expect(data.error).toBe('instanceId query param is required');
	});
});
