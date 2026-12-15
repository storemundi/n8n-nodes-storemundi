// Tests against the built nodes (npm test builds first). A fake n8n context records every API request.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');

const { StoreMundi } = require('../dist/nodes/StoreMundi/StoreMundi.node.js');
const {
	StoreMundiTrigger,
	verifySignature,
} = require('../dist/nodes/StoreMundiTrigger/StoreMundiTrigger.node.js');
const {
	searchQuery,
	cleanDomain,
	toList,
} = require('../dist/nodes/StoreMundi/GenericFunctions.js');

/** A fake IExecuteFunctions: `params` per item (or one object for all), `answer(request)` gives the API's body. */
function context({ items, params, answer, continueOnFail = false, staticData = {} }) {
	const requests = [];
	const ctx = {
		getInputData: () => items.map((json) => ({ json })),
		getNodeParameter: (name, i, fallback) => {
			const p = Array.isArray(params) ? params[i] : params;
			return name in p ? p[name] : fallback;
		},
		getNode: () => ({
			name: 'StoreMundi',
			type: 'n8n-nodes-storemundi.storeMundi',
			typeVersion: 1,
			parameters: {},
		}),
		continueOnFail: () => continueOnFail,
		getWorkflowStaticData: () => staticData,
		helpers: {
			httpRequestWithAuthentication: async (credential, options) => {
				assert.equal(credential, 'storeMundiApi');
				requests.push(options);
				assert.equal(options.returnFullResponse, true);
				const r = answer(options);
				return r && r.statusCode ? r : { statusCode: 200, headers: {}, body: r };
			},
		},
	};
	return { ctx, requests };
}

const run = (c) => new StoreMundi().execute.call(c.ctx);

test('searchQuery turns filters into the query of /api/v1/shops/', () => {
	const qs = searchQuery(
		{
			country: 'NL, be',
			platform: 'Shopify',
			uses: ['klaviyo', 'gorgias'],
			revenue: '1-10m',
			withEmail: true,
			freeShipping: false,
			minProducts: 0,
			minVisits: '',
		},
		'revenue',
	);
	assert.deepEqual(qs, {
		country: ['NL', 'be'],
		platform: ['Shopify'],
		uses: ['klaviyo', 'gorgias'],
		revenue: '1-10m',
		email: '1',
		sort: 'revenue',
	});
});

test('cleanDomain and toList', () => {
	assert.equal(cleanDomain(' https://www.Example.nl/shop?x=1 '), 'example.nl');
	assert.deepEqual(toList('a.nl, b.de\nc.be;;'), ['a.nl', 'b.de', 'c.be']);
});

test('Shop → Get sends the key-authenticated request and simplifies', async () => {
	const c = context({
		items: [{}],
		params: {
			resource: 'shop',
			operation: 'get',
			domain: 'https://www.voorbeeld.nl/',
			simplify: true,
		},
		answer: () => ({
			rows_left: 9,
			shop: { domain: 'voorbeeld.nl', platform: 'Shopify', secret_field: 1 },
		}),
	});
	const [out] = await run(c);
	assert.equal(c.requests[0].url, 'https://storemundi.eu/api/v1/shops/voorbeeld.nl/');
	assert.equal(c.requests[0].method, 'GET');
	assert.deepEqual(out, [
		{ json: { domain: 'voorbeeld.nl', platform: 'Shopify' }, pairedItem: { item: 0 } },
	]);
});

test('Shop → Search follows next links up to the limit', async () => {
	let page = 0;
	const c = context({
		items: [{}],
		params: {
			resource: 'shop',
			operation: 'search',
			returnAll: false,
			limit: 3,
			sort: '',
			filters: { country: 'NL' },
			simplify: false,
		},
		answer: () => {
			page++;
			return {
				shops: [{ domain: `a${page}.nl` }, { domain: `b${page}.nl` }],
				next: page < 5 ? `/api/v1/shops/?country=NL&page=${page + 1}` : null,
			};
		},
	});
	const [out] = await run(c);
	assert.equal(out.length, 3);
	assert.equal(c.requests.length, 2);
	assert.deepEqual(c.requests[0].qs, { country: ['NL'], per_page: '3' });
	assert.equal(c.requests[0].arrayFormat, 'repeat');
	assert.equal(c.requests[1].url, 'https://storemundi.eu/api/v1/shops/?country=NL&page=2');
});

test('Shop → Lookup batches all items, pairs results and keeps unknown domains', async () => {
	const domains = Array.from({ length: 150 }, (_, i) => `shop${i}.nl`);
	domains.push('SHOP0.nl'); // a duplicate of item 0
	const c = context({
		items: domains.map((d) => ({ website: d })),
		params: domains.map((d) => ({
			resource: 'shop',
			operation: 'lookup',
			domain: d,
			simplify: true,
			includeUnknown: true,
		})),
		answer: (req) => ({
			shops: req.body.domains
				.filter((d) => d !== 'shop5.nl')
				.map((d) => ({ domain: d, platform: 'Shopify' })),
			unknown: req.body.domains.includes('shop5.nl')
				? [{ domain: 'shop5.nl', status: 'queued' }]
				: [],
			invalid: [],
		}),
	});
	const [out] = await run(c);
	assert.equal(c.requests.length, 2, 'two requests for 150 unique domains');
	assert.equal(c.requests[0].body.domains.length, 100);
	const first = out.find((o) => o.json.domain === 'shop0.nl');
	assert.deepEqual(first.pairedItem, [{ item: 0 }, { item: 150 }]);
	assert.equal(first.json.status, 'found');
	assert.deepEqual(out.find((o) => o.json.domain === 'shop5.nl').json, {
		domain: 'shop5.nl',
		status: 'queued',
	});
	assert.equal(out.length, 150);
});

test('Selection → Get New Matches remembers the cursor per selection', async () => {
	const staticData = {};
	const params = {
		resource: 'selection',
		operation: 'newMatches',
		selectionId: 'sel1',
		rememberCursor: true,
		limit: 50,
		simplify: true,
	};
	const answer = (req) => ({
		shops: [{ domain: 'new.nl' }],
		next_cursor: req.qs.cursor ? '200.2' : '100.1',
	});
	const one = context({ items: [{}], params, answer, staticData });
	await run(one);
	assert.equal(one.requests[0].qs.cursor, undefined);
	assert.deepEqual(staticData.cursors, { sel1: '100.1' });
	const two = context({ items: [{}], params, answer, staticData });
	const [out] = await run(two);
	assert.equal(two.requests[0].qs.cursor, '100.1');
	assert.equal(two.requests[0].url, 'https://storemundi.eu/api/v1/selections/sel1/new/');
	assert.deepEqual(staticData.cursors, { sel1: '200.2' });
	assert.deepEqual(out[0].json, { domain: 'new.nl' });
});

test('Selection → Create sends the filters as a query string', async () => {
	const c = context({
		items: [{}],
		params: {
			resource: 'selection',
			operation: 'create',
			name: 'ICP',
			filters: { country: 'NL,BE', uses: 'klaviyo' },
		},
		answer: () => ({ selection: { id: 'abc', name: 'ICP' }, created: true }),
	});
	const [out] = await run(c);
	assert.deepEqual(c.requests[0].body, {
		query: 'country=NL&country=BE&uses=klaviyo',
		name: 'ICP',
	});
	assert.deepEqual(out[0].json, { id: 'abc', name: 'ICP', created: true });
});

test('API errors carry the API message; continueOnFail keeps going', async () => {
	const fail = () => ({
		statusCode: 402,
		headers: {},
		body: { error: 'The webshops of this month are spent.' },
	});
	const c = context({
		items: [{}],
		params: { resource: 'account', operation: 'get' },
		answer: fail,
	});
	await assert.rejects(run(c), /webshops of this month are spent/);
	const soft = context({
		items: [{}, {}],
		params: { resource: 'account', operation: 'get' },
		answer: fail,
		continueOnFail: true,
	});
	const [out] = await run(soft);
	assert.equal(out.length, 2);
	assert.match(out[0].json.error, /spent/);
});

test('A per-minute limit with a short Retry-After is waited out', async () => {
	let n = 0;
	const c = context({
		items: [{}],
		params: { resource: 'account', operation: 'get' },
		answer: () =>
			++n === 1
				? { statusCode: 429, headers: { 'retry-after': '1' }, body: { error: 'Slow down' } }
				: { plan_name: 'Pro' },
	});
	const [out] = await run(c);
	assert.equal(c.requests.length, 2);
	assert.deepEqual(out[0].json, { plan_name: 'Pro' });
});

test('verifySignature accepts StoreMundi signatures and refuses tampering and old ones', () => {
	const secret = 'whsec_' + 'ab'.repeat(24);
	const body = JSON.stringify({ id: 'd1', events: [{ kind: 'platform_switch' }] });
	const t = 1_800_000_000;
	const header = `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;
	assert.equal(verifySignature(secret, header, body, t + 5), true);
	assert.equal(verifySignature(secret, header, body + ' ', t + 5), false);
	assert.equal(verifySignature('whsec_other', header, body, t + 5), false);
	assert.equal(verifySignature(secret, header, body, t + 3600), false);
	assert.equal(verifySignature(secret, 'garbage', body, t), false);
});

test('Trigger registers, finds and deletes its webhook', async () => {
	const staticData = {};
	const requests = [];
	const webhooks = [];
	const ctx = {
		getWorkflowStaticData: () => staticData,
		getNodeWebhookUrl: () => 'https://n8n.example-company.com/webhook/abc/webhook',
		getNodeParameter: (name) =>
			({ selectionId: 'sel1', kinds: ['platform_switch', 'went_live'] })[name],
		getNode: () => ({ name: 'StoreMundi Trigger' }),
		logger: { warn: () => {} },
		helpers: {
			httpRequestWithAuthentication: async (_c, req) => ({
				statusCode: 200,
				headers: {},
				body: await answerHook(req),
			}),
		},
	};
	async function answerHook(req) {
		requests.push(req);
		if (req.method === 'POST') {
			webhooks.push({ id: 'w1', url: req.body.url, selection_id: req.body.selection_id });
			return { webhook: { id: 'w1' }, secret: 'whsec_x' };
		}
		if (req.method === 'GET') return { webhooks };
		return { deleted: true };
	}
	const hooks = new StoreMundiTrigger().webhookMethods.default;
	assert.equal(await hooks.checkExists.call(ctx), false);
	assert.equal(await hooks.create.call(ctx), true);
	assert.deepEqual(requests[0].body, {
		selection_id: 'sel1',
		url: 'https://n8n.example-company.com/webhook/abc/webhook',
		kinds: ['platform_switch', 'went_live'],
	});
	assert.deepEqual(staticData, { webhookId: 'w1', secret: 'whsec_x' });
	assert.equal(await hooks.checkExists.call(ctx), true);
	assert.equal(await hooks.delete.call(ctx), true);
	assert.equal(requests.at(-1).method, 'DELETE');
	assert.equal(requests.at(-1).url, 'https://storemundi.eu/api/v1/webhooks/w1/');
	assert.deepEqual(staticData, {});
});

test('Trigger webhook checks the signature and splits events', async () => {
	const secret = 'whsec_test';
	const delivery = {
		id: 'd1',
		type: 'changes',
		selection: { id: 'sel1', name: 'ICP' },
		events: [
			{ id: '1', kind: 'went_live', domain: 'a.nl' },
			{ id: '2', kind: 'added', domain: 'b.nl' },
		],
	};
	const raw = JSON.stringify(delivery);
	const t = Math.floor(Date.now() / 1000);
	const sig = `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')}`;
	const make = (header) => {
		const res = {
			code: 200,
			status(c) {
				this.code = c;
				return this;
			},
			json() {
				return this;
			},
		};
		return {
			res,
			ctx: {
				getRequestObject: () => ({ rawBody: Buffer.from(raw), body: delivery }),
				getResponseObject: () => res,
				getWorkflowStaticData: () => ({ secret }),
				getHeaderData: () => ({ 'storemundi-signature': header }),
				getBodyData: () => delivery,
				getNodeParameter: () => 'events',
				helpers: { returnJsonArray: (a) => a.map((json) => ({ json })) },
			},
		};
	};
	const ok = make(sig);
	const r = await new StoreMundiTrigger().webhook.call(ok.ctx);
	assert.equal(r.workflowData[0].length, 2);
	assert.deepEqual(r.workflowData[0][0].json, {
		id: '1',
		kind: 'went_live',
		domain: 'a.nl',
		delivery_id: 'd1',
		selection_id: 'sel1',
		selection_name: 'ICP',
	});
	const bad = make(sig.replace(/v1=./, 'v1=0'));
	const r2 = await new StoreMundiTrigger().webhook.call(bad.ctx);
	assert.equal(bad.res.code, 401);
	assert.deepEqual(r2, { noWebhookResponse: true });
});
