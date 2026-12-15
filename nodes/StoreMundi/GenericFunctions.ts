import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, sleep } from 'n8n-workflow';

export const BASE_URL = 'https://storemundi.eu';

/** The compact fields a search returns when Simplify is on: the same set as the StoreMundi MCP server and CLI. */
export const DEFAULT_FIELDS = [
	'domain',
	'name',
	'country',
	'platform',
	'tools',
	'industry',
	'size',
	'visit_class',
	'merchant_size',
	'revenue',
	'revenue_currency',
	'revenue_estimate',
	'brands',
	'city',
	'company_name',
	'general_email',
	'general_phone',
	'marketplaces',
	'url',
];

/** Most domains the lookup endpoint takes in one request. */
export const LOOKUP_CHUNK = 100;

type Context = IExecuteFunctions | ILoadOptionsFunctions | IHookFunctions;

/** Longest Retry-After (seconds) worth waiting for within one execution, and how often to wait. */
const RETRY_MAX_SECONDS = 60;
const RETRIES = 2;

/**
 * One call to the StoreMundi API with the stored key. `path` is relative to the site and may carry its own query
 * string (the `next` links the API returns do). A per-minute limit with a short Retry-After is waited out; other
 * errors keep the API's own message, which says how to fix them (key unknown, month's webshops spent, ...).
 */
export async function storeMundiApiRequest(
	this: Context,
	method: IHttpRequestMethods,
	path: string,
	body?: IDataObject,
	qs?: IDataObject,
	itemIndex?: number,
): Promise<IDataObject> {
	const options: IHttpRequestOptions = {
		method,
		url: `${BASE_URL}${path}`,
		headers: { Accept: 'application/json' },
		json: true,
		returnFullResponse: true,
		ignoreHttpStatusErrors: true,
	};
	if (body !== undefined) options.body = body;
	if (qs !== undefined) {
		options.qs = qs;
		// Repeated filters (country=NL&country=BE) as the API reads them.
		options.arrayFormat = 'repeat';
	}
	for (let attempt = 0; ; attempt++) {
		const response = (await this.helpers.httpRequestWithAuthentication.call(
			this,
			'storeMundiApi',
			options,
		)) as { statusCode: number; headers: IDataObject; body: unknown };
		const status = Number(response.statusCode);
		const data = (
			response.body && typeof response.body === 'object' ? response.body : {}
		) as IDataObject;
		if (status >= 200 && status < 300) return data;
		const retryAfter = Number(response.headers?.['retry-after']);
		if (status === 429 && attempt < RETRIES && retryAfter > 0 && retryAfter <= RETRY_MAX_SECONDS) {
			await sleep(retryAfter * 1000);
			continue;
		}
		const apiMessage =
			typeof data.error === 'string' ? data.error : `StoreMundi answered with status ${status}`;
		const message = `${apiMessage}${retryAfter > 0 ? ` (retry after ${retryAfter} seconds)` : ''}`;
		throw new NodeApiError(
			this.getNode(),
			{ message, httpCode: String(status), ...data } as JsonObject,
			{
				message,
				httpCode: String(status),
				description:
					status === 401
						? 'Check the API key of the StoreMundi credential (Account → API on storemundi.eu).'
						: undefined,
				...(itemIndex !== undefined ? { itemIndex } : {}),
			},
		);
	}
}

/** A domain as the API wants it in a path: lower case, without scheme, www or path. */
export function cleanDomain(raw: string): string {
	return String(raw)
		.trim()
		.toLowerCase()
		.replace(/^[a-z]+:\/\//, '')
		.replace(/^www\./, '')
		.replace(/[/?#].*$/, '');
}

/** A comma, semicolon, space or newline separated list, or an array from an expression, as clean strings. */
export function toList(value: unknown): string[] {
	const parts = Array.isArray(value) ? value : String(value ?? '').split(/[\s,;]+/);
	return parts.map((v) => String(v).trim()).filter(Boolean);
}

/** Only the default fields of a webshop. */
export function simplifyShop(shop: IDataObject): IDataObject {
	const out: IDataObject = {};
	for (const key of DEFAULT_FIELDS) if (key in shop) out[key] = shop[key];
	return out;
}

/** Split a list into chunks of n. */
export function chunk<T>(items: T[], n: number): T[][] {
	const out: T[][] = [];
	for (let i = 0; i < items.length; i += n) out.push(items.slice(i, i + n));
	return out;
}

/** Search filter fields of the node → query parameters of /api/v1/shops/ (the same as Find webshops on the site). */
export const LIST_FILTERS: Record<string, string> = {
	country: 'country',
	platform: 'platform',
	uses: 'uses',
	notUses: 'not',
};
export const TEXT_FILTERS: Record<string, string> = {
	keywords: 'q',
	brand: 'brand',
	productType: 'ptype',
	industry: 'industry',
	revenue: 'revenue',
	sells: 'sells',
	signal: 'signal',
	carrier: 'carrier',
	ads: 'ads',
	size: 'size',
	segment: 'segment',
	minProducts: 'min',
	maxProducts: 'max',
	minVisits: 'visit',
	cookieBanner: 'banner',
	contact: 'contact',
};
export const BOOLEAN_FILTERS: Record<string, string> = {
	withEmail: 'email',
	withPhone: 'phone',
	withRegistration: 'reg',
	companiesOnly: 'company',
	ean: 'ean',
	freeShipping: 'freeship',
	freeReturns: 'freeret',
	changedToolLast30Days: 'switched',
	switchedPlatformLast2Years: 'moved',
	newShops: 'new',
	rangeGrew: 'grew',
	noConsentMode: 'nocm',
	trackersBeforeChoice: 'trackers',
	rejectNotFirstLayer: 'reject',
};

/** The query of /api/v1/shops/ for the node's filters. Lists become repeated parameters. */
export function searchQuery(filters: IDataObject, sort: string): IDataObject {
	const qs: IDataObject = {};
	for (const [field, param] of Object.entries(LIST_FILTERS)) {
		const values = toList(filters[field]);
		if (values.length) qs[param] = values;
	}
	for (const [field, param] of Object.entries(TEXT_FILTERS)) {
		const value = filters[field];
		if (value !== undefined && value !== null && String(value).trim() !== '' && value !== 0) {
			qs[param] = String(value).trim();
		}
	}
	for (const [field, param] of Object.entries(BOOLEAN_FILTERS)) {
		if (filters[field] === true) qs[param] = '1';
	}
	if (sort) qs.sort = sort;
	return qs;
}
