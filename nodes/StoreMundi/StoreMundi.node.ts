import type {
	IDataObject,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import {
	accountProperties,
	agencyProperties,
	changeProperties,
	selectionProperties,
	shopProperties,
	toolProperties,
} from './descriptions';
import {
	chunk,
	cleanDomain,
	LOOKUP_CHUNK,
	searchQuery,
	simplifyShop,
	storeMundiApiRequest,
	toList,
} from './GenericFunctions';

/** Most rows the API gives per page. */
const PAGE = 1000;

export class StoreMundi implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'StoreMundi',
		name: 'storeMundi',
		icon: { light: 'file:storemundi.svg', dark: 'file:storemundi.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description:
			'Look up, search and watch over a million European webshops: platform, tools, agency, revenue, contact details and switches',
		defaults: { name: 'StoreMundi' },
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		usableAsTool: true,
		credentials: [{ name: 'storeMundiApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Account', value: 'account' },
					{ name: 'Agency', value: 'agency' },
					{ name: 'Change', value: 'change' },
					{ name: 'Selection', value: 'selection' },
					{ name: 'Shop', value: 'shop' },
					{ name: 'Tool', value: 'tool' },
				],
				default: 'shop',
			},
			...shopProperties,
			...changeProperties,
			...selectionProperties,
			...toolProperties,
			...agencyProperties,
			...accountProperties,
		],
	};

	methods = {
		loadOptions: {
			async getSelections(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const body = await storeMundiApiRequest.call(this, 'GET', '/api/v1/selections/');
				return ((body.selections as IDataObject[]) ?? []).map((s) => ({
					name: String(s.name ?? s.id),
					value: String(s.id),
				}));
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const resource = this.getNodeParameter('resource', 0) as string;
		const operation = this.getNodeParameter('operation', 0) as string;

		// Lookup reads the domain of every item and asks for 100 at a time instead of one request per item.
		if (resource === 'shop' && operation === 'lookup') return [await lookup.call(this, items)];

		const out: INodeExecutionData[] = [];
		for (let i = 0; i < items.length; i++) {
			let results: IDataObject[];
			if (!this.continueOnFail()) {
				results = await runOne.call(this, resource, operation, i);
			} else {
				try {
					results = await runOne.call(this, resource, operation, i);
				} catch (error) {
					out.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
			}
			for (const json of results) out.push({ json, pairedItem: { item: i } });
		}
		return [out];
	}
}

const path = (strings: TemplateStringsArray, ...values: string[]) =>
	strings.reduce(
		(acc, s, n) => acc + s + (n < values.length ? encodeURIComponent(values[n]) : ''),
		'',
	);

function requireDomain(this: IExecuteFunctions, raw: string, i: number): string {
	const domain = cleanDomain(raw);
	if (!domain.includes('.')) {
		throw new NodeOperationError(this.getNode(), `"${raw}" is not a domain, such as example.nl`, {
			itemIndex: i,
		});
	}
	return domain;
}

/** Follow the API's `next` links until `max` rows (or all of them). */
async function paged(
	this: IExecuteFunctions,
	first: string,
	qs: IDataObject,
	key: string,
	max: number | null,
	i: number,
): Promise<IDataObject[]> {
	const rows: IDataObject[] = [];
	let body = await storeMundiApiRequest.call(this, 'GET', first, undefined, qs, i);
	rows.push(...((body[key] as IDataObject[]) ?? []));
	while ((max === null || rows.length < max) && typeof body.next === 'string' && body.next) {
		body = await storeMundiApiRequest.call(this, 'GET', body.next, undefined, undefined, i);
		const page = (body[key] as IDataObject[]) ?? [];
		if (!page.length) break;
		rows.push(...page);
	}
	return max === null ? rows : rows.slice(0, max);
}

async function runOne(
	this: IExecuteFunctions,
	resource: string,
	operation: string,
	i: number,
): Promise<IDataObject[]> {
	const simplifyOn = () => this.getNodeParameter('simplify', i, true) as boolean;
	const limitOf = () =>
		this.getNodeParameter('returnAll', i, false)
			? null
			: (this.getNodeParameter('limit', i, 50) as number);

	if (resource === 'shop') {
		if (operation === 'get') {
			const domain = requireDomain.call(this, this.getNodeParameter('domain', i) as string, i);
			const body = await storeMundiApiRequest.call(
				this,
				'GET',
				path`/api/v1/shops/${domain}/`,
				undefined,
				undefined,
				i,
			);
			const shop = (body.shop as IDataObject) ?? body;
			return [simplifyOn() ? simplifyShop(shop) : shop];
		}
		if (operation === 'history') {
			const domain = requireDomain.call(this, this.getNodeParameter('domain', i) as string, i);
			return [
				await storeMundiApiRequest.call(
					this,
					'GET',
					path`/api/v1/shops/${domain}/history/`,
					undefined,
					undefined,
					i,
				),
			];
		}
		if (operation === 'search') {
			const max = limitOf();
			const qs = searchQuery(
				this.getNodeParameter('filters', i, {}) as IDataObject,
				this.getNodeParameter('sort', i, '') as string,
			);
			qs.per_page = String(max === null ? PAGE : Math.min(max, PAGE));
			const shops = await paged.call(this, '/api/v1/shops/', qs, 'shops', max, i);
			return simplifyOn() ? shops.map(simplifyShop) : shops;
		}
		if (operation === 'lookalikes') {
			const domains = [
				...new Set(toList(this.getNodeParameter('domains', i)).map(cleanDomain)),
			].filter((d) => d.includes('.'));
			if (!domains.length)
				throw new NodeOperationError(this.getNode(), 'Give one or more customer domains.', {
					itemIndex: i,
				});
			if (domains.length > LOOKUP_CHUNK) {
				throw new NodeOperationError(
					this.getNode(),
					`At most ${LOOKUP_CHUNK} customer domains; you gave ${domains.length}.`,
					{ itemIndex: i },
				);
			}
			const body = await storeMundiApiRequest.call(
				this,
				'POST',
				'/api/v1/lookalikes/',
				{
					domains,
					limit: this.getNodeParameter('limit', i, 50) as number,
				},
				undefined,
				i,
			);
			return ((body.matches ?? body.shops) as IDataObject[]) ?? [];
		}
	}

	if (resource === 'change' && operation === 'getAll') {
		const filters = this.getNodeParameter('filters', i, {}) as IDataObject;
		const since = this.getNodeParameter('since', i, '') as string;
		const qs: IDataObject = {};
		if (since) qs.since = String(since).slice(0, 10);
		if (filters.country) qs.country = String(filters.country).trim().toUpperCase();
		if (filters.kind) qs.kind = filters.kind;
		if (filters.domain) qs.domain = cleanDomain(String(filters.domain));
		if (filters.tool) qs.tool = String(filters.tool).trim().toLowerCase();
		if (filters.business === true) qs.scope = 'business';
		return paged.call(this, '/api/v1/changes/', qs, 'changes', limitOf(), i);
	}

	if (resource === 'selection') {
		if (operation === 'getAll') {
			const body = await storeMundiApiRequest.call(
				this,
				'GET',
				'/api/v1/selections/',
				undefined,
				undefined,
				i,
			);
			return (body.selections as IDataObject[]) ?? [];
		}
		if (operation === 'create') {
			const qs = searchQuery(this.getNodeParameter('filters', i, {}) as IDataObject, '');
			const query = new URLSearchParams();
			for (const [k, v] of Object.entries(qs))
				for (const one of ([] as unknown[]).concat(v)) query.append(k, String(one));
			if (![...query.keys()].length) {
				throw new NodeOperationError(
					this.getNode(),
					'Add at least one filter: a selection of every webshop has nothing to watch.',
					{ itemIndex: i },
				);
			}
			const name = (this.getNodeParameter('name', i, '') as string).trim();
			const body = await storeMundiApiRequest.call(
				this,
				'POST',
				'/api/v1/selections/',
				{
					query: query.toString(),
					...(name ? { name } : {}),
				},
				undefined,
				i,
			);
			return [{ ...((body.selection as IDataObject) ?? {}), created: body.created }];
		}
		if (operation === 'newMatches') {
			const id = this.getNodeParameter('selectionId', i) as string;
			const remember = this.getNodeParameter('rememberCursor', i, true) as boolean;
			const store = this.getWorkflowStaticData('node');
			const cursors = (store.cursors as IDataObject | undefined) ?? {};
			const cursor = remember
				? (cursors[id] as string | undefined)
				: (this.getNodeParameter('cursor', i, '') as string);
			const qs: IDataObject = { per_page: String(this.getNodeParameter('limit', i, 50)) };
			if (cursor) qs.cursor = cursor;
			const body = await storeMundiApiRequest.call(
				this,
				'GET',
				path`/api/v1/selections/${id}/new/`,
				undefined,
				qs,
				i,
			);
			if (remember && typeof body.next_cursor === 'string')
				store.cursors = { ...cursors, [id]: body.next_cursor };
			const shops = ((body.shops as IDataObject[]) ?? []).map((s) =>
				simplifyOn() ? simplifyShop(s) : s,
			);
			// Without a remembered position the next cursor rides along on each webshop, for the next call.
			return remember ? shops : shops.map((s) => ({ ...s, next_cursor: body.next_cursor }));
		}
	}

	if (resource === 'tool') {
		const country = (this.getNodeParameter('country', i, '') as string).trim().toUpperCase();
		if (operation === 'getAll') {
			const category = (this.getNodeParameter('category', i, '') as string).trim().toLowerCase();
			const qs: IDataObject = {};
			if (country) qs.country = country;
			if (category) qs.category = category;
			const body = await storeMundiApiRequest.call(this, 'GET', '/api/v1/tools/', undefined, qs, i);
			return (body.tools as IDataObject[]) ?? [];
		}
		if (operation === 'get') {
			const slug = (this.getNodeParameter('slug', i) as string).trim().toLowerCase();
			return [
				await storeMundiApiRequest.call(
					this,
					'GET',
					path`/api/v1/tools/${slug}/`,
					undefined,
					country ? { country } : undefined,
					i,
				),
			];
		}
	}

	if (resource === 'agency') {
		if (operation === 'getAll') {
			const country = (this.getNodeParameter('country', i, '') as string).trim().toUpperCase();
			const body = await storeMundiApiRequest.call(
				this,
				'GET',
				'/api/v1/agencies/',
				undefined,
				country ? { country } : undefined,
				i,
			);
			return (body.agencies as IDataObject[]) ?? [];
		}
		if (operation === 'get') {
			const domain = requireDomain.call(this, this.getNodeParameter('domain', i) as string, i);
			return [
				await storeMundiApiRequest.call(
					this,
					'GET',
					path`/api/v1/agencies/${domain}/`,
					undefined,
					undefined,
					i,
				),
			];
		}
	}

	if (resource === 'account' && operation === 'get') {
		return [
			await storeMundiApiRequest.call(this, 'GET', '/api/v1/account/', undefined, undefined, i),
		];
	}

	throw new NodeOperationError(
		this.getNode(),
		`The operation "${operation}" is not known for "${resource}".`,
		{ itemIndex: i },
	);
}

/**
 * Shop → Lookup: the domain of every input item, sent 100 at a time. Each webshop comes back paired with the items
 * that asked for it; unknown domains get an item with their status when Include Unknown Domains is on.
 */
async function lookup(
	this: IExecuteFunctions,
	items: INodeExecutionData[],
): Promise<INodeExecutionData[]> {
	const out: INodeExecutionData[] = [];
	const byDomain = new Map<string, number[]>();
	for (let i = 0; i < items.length; i++) {
		const raw = this.getNodeParameter('domain', i) as string;
		const domain = cleanDomain(raw);
		if (!domain.includes('.')) {
			if (this.continueOnFail()) {
				out.push({
					json: { domain: raw, status: 'invalid', error: `"${raw}" is not a domain` },
					pairedItem: { item: i },
				});
				continue;
			}
			throw new NodeOperationError(this.getNode(), `"${raw}" is not a domain, such as example.nl`, {
				itemIndex: i,
			});
		}
		byDomain.set(domain, [...(byDomain.get(domain) ?? []), i]);
	}
	const simplify = this.getNodeParameter('simplify', 0, true) as boolean;
	const includeUnknown = this.getNodeParameter('includeUnknown', 0, true) as boolean;
	const pair = (domain: string) => (byDomain.get(domain) ?? []).map((item) => ({ item }));

	for (const part of chunk([...byDomain.keys()], LOOKUP_CHUNK)) {
		const ask = () =>
			storeMundiApiRequest.call(
				this,
				'POST',
				'/api/v1/shops/lookup/',
				{ domains: part },
				undefined,
				byDomain.get(part[0])?.[0],
			);
		let body: IDataObject;
		if (!this.continueOnFail()) {
			body = await ask();
		} else {
			try {
				body = await ask();
			} catch (error) {
				for (const d of part)
					out.push({
						json: { domain: d, status: 'error', error: (error as Error).message },
						pairedItem: pair(d),
					});
				continue;
			}
		}
		for (const shop of (body.shops as IDataObject[]) ?? []) {
			const domain = String(shop.domain ?? '');
			out.push({
				json: { ...(simplify ? simplifyShop(shop) : shop), status: 'found' },
				pairedItem: pair(domain),
			});
		}
		if (!includeUnknown) continue;
		const overLimit = new Set(((body.over_limit as string[]) ?? []).map(String));
		for (const d of overLimit)
			out.push({ json: { domain: d, status: 'over_monthly_limit' }, pairedItem: pair(d) });
		for (const u of (body.unknown as IDataObject[]) ?? []) {
			const d = String(u.domain ?? '');
			if (!overLimit.has(d))
				out.push({
					json: { ...u, domain: d, status: String(u.status ?? 'unknown') },
					pairedItem: pair(d),
				});
		}
		for (const d of (body.invalid as string[]) ?? [])
			out.push({ json: { domain: d, status: 'invalid' }, pairedItem: pair(cleanDomain(d)) });
	}
	return out;
}
