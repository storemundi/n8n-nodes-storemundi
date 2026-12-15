import type { INodeProperties } from 'n8n-workflow';

const COUNTRY_HINT = 'Two-letter codes, comma-separated, e.g. NL,BE,DE';

/** The search filters, shared by Shop → Search and Selection → Create. */
export const searchFilters: INodeProperties['options'] = [
	{
		displayName: 'Ads',
		name: 'ads',
		type: 'options',
		default: '',
		options: [
			{ name: 'Any', value: '' },
			{ name: 'Running Any Ads', value: 'any' },
			{ name: 'Running Meta Ads', value: 'meta' },
			{ name: 'Running Google Ads', value: 'google' },
		],
	},
	{
		displayName: 'Brand',
		name: 'brand',
		type: 'string',
		default: '',
		placeholder: 'Nike',
		description: 'Webshops that sell this brand',
	},
	{
		displayName: 'Carrier',
		name: 'carrier',
		type: 'string',
		default: '',
		placeholder: 'PostNL',
		description: 'Webshops that ship with this carrier',
	},
	{
		displayName: 'Changed a Tool in the Last 30 Days',
		name: 'changedToolLast30Days',
		type: 'boolean',
		default: false,
	},
	{
		displayName: 'Companies Only',
		name: 'companiesOnly',
		type: 'boolean',
		default: false,
		description: 'Whether to return only webshops with a known company behind them',
	},
	{
		displayName: 'Contact',
		name: 'contact',
		type: 'options',
		default: '',
		options: [
			{ name: 'Any', value: '' },
			{ name: 'Reachable by Email', value: 'email' },
			{ name: 'Reachable by Phone', value: 'call' },
		],
	},
	{
		displayName: 'Cookie Banner',
		name: 'cookieBanner',
		type: 'options',
		default: '',
		options: [
			{ name: 'Any', value: '' },
			{ name: 'Has a Cookie Banner', value: 'any' },
			{ name: 'Has No Cookie Banner', value: 'none' },
		],
	},
	{
		displayName: 'Country',
		name: 'country',
		type: 'string',
		default: '',
		placeholder: 'NL,BE',
		description: COUNTRY_HINT,
	},
	{
		displayName: 'Does Not Use',
		name: 'notUses',
		type: 'string',
		default: '',
		placeholder: 'mailchimp',
		description:
			'Tool slugs the webshop must not use, comma-separated. Tool → Get Many gives every slug.',
	},
	{
		displayName: 'EAN Codes',
		name: 'ean',
		type: 'boolean',
		default: false,
		description: 'Whether to return only webshops that show EAN codes on their products',
	},
	{
		displayName: 'Free Returns',
		name: 'freeReturns',
		type: 'boolean',
		default: false,
	},
	{
		displayName: 'Free Shipping',
		name: 'freeShipping',
		type: 'boolean',
		default: false,
	},
	{
		displayName: 'Industry',
		name: 'industry',
		type: 'string',
		default: '',
		placeholder: 'Fashion',
	},
	{
		displayName: 'Keywords',
		name: 'keywords',
		type: 'string',
		default: '',
		description: 'Words in the webshop name, description or products',
	},
	{
		displayName: 'Max Products',
		name: 'maxProducts',
		type: 'number',
		typeOptions: { minValue: 0 },
		default: 0,
		description: 'Most products in the range. 0 means no maximum.',
	},
	{
		displayName: 'Merchant Segment',
		name: 'segment',
		type: 'options',
		default: '',
		options: [
			{ name: 'Any', value: '' },
			{ name: 'Enterprise', value: 'enterprise' },
			{ name: 'Large', value: 'large' },
			{ name: 'Medium', value: 'medium' },
			{ name: 'Micro', value: 'micro' },
			{ name: 'Small', value: 'small' },
		],
	},
	{
		displayName: 'Min Monthly Visits',
		name: 'minVisits',
		type: 'options',
		default: '',
		options: [
			{ name: '1,000+', value: '1000' },
			{ name: '1,000,000+', value: '1000000' },
			{ name: '10,000+', value: '10000' },
			{ name: '100,000+', value: '100000' },
			{ name: '5,000+', value: '5000' },
			{ name: '50,000+', value: '50000' },
			{ name: '500,000+', value: '500000' },
			{ name: 'Any', value: '' },
		],
	},
	{
		displayName: 'Min Products',
		name: 'minProducts',
		type: 'number',
		typeOptions: { minValue: 0 },
		default: 0,
		description: 'Fewest products in the range. 0 means no minimum.',
	},
	{
		displayName: 'New Webshops',
		name: 'newShops',
		type: 'boolean',
		default: false,
		description: 'Whether to return only webshops that are new in StoreMundi',
	},
	{
		displayName: 'No Google Consent Mode',
		name: 'noConsentMode',
		type: 'boolean',
		default: false,
	},
	{
		displayName: 'Platform',
		name: 'platform',
		type: 'string',
		default: '',
		placeholder: 'Shopify,WooCommerce',
		description: 'Shop platforms, comma-separated',
	},
	{
		displayName: 'Product Range Grew',
		name: 'rangeGrew',
		type: 'boolean',
		default: false,
	},
	{
		displayName: 'Product Type',
		name: 'productType',
		type: 'string',
		default: '',
		placeholder: 'sneakers',
	},
	{
		displayName: 'Range Size',
		name: 'size',
		type: 'options',
		default: '',
		options: [
			{ name: 'Any', value: '' },
			{ name: 'Small (Under 500 Products)', value: 'small' },
			{ name: 'Medium (500 to 5,000 Products)', value: 'medium' },
			{ name: 'Large (5,000+ Products)', value: 'large' },
		],
	},
	{
		displayName: 'Reject Not in First Layer',
		name: 'rejectNotFirstLayer',
		type: 'boolean',
		default: false,
		description: 'Whether to return only webshops whose cookie banner hides the reject button',
	},
	{
		displayName: 'Revenue',
		name: 'revenue',
		type: 'options',
		default: '',
		options: [
			{ name: 'Any', value: '' },
			{ name: 'Any Known Revenue', value: 'any' },
			{ name: 'From €1 to 10 Million', value: '1-10m' },
			{ name: 'From €10 to 50 Million', value: '10-50m' },
			{ name: 'From €50 Million', value: '50m' },
			{ name: 'Under €1 Million', value: 'lt1m' },
		],
	},
	{
		displayName: 'Sells On',
		name: 'sells',
		type: 'string',
		default: '',
		placeholder: 'bol',
		description: 'A marketplace slug (bol, amazon, ...) or "any" for webshops on any marketplace',
	},
	{
		displayName: 'Signal',
		name: 'signal',
		type: 'string',
		default: '',
		placeholder: 'b2b',
		description: 'A business signal, such as b2b',
	},
	{
		displayName: 'Switched Platform in the Last 2 Years',
		name: 'switchedPlatformLast2Years',
		type: 'boolean',
		default: false,
	},
	{
		displayName: 'Trackers Before Consent',
		name: 'trackersBeforeChoice',
		type: 'boolean',
		default: false,
		description: 'Whether to return only webshops that load trackers before the visitor chooses',
	},
	{
		displayName: 'Uses',
		name: 'uses',
		type: 'string',
		default: '',
		placeholder: 'klaviyo',
		description: 'Tool slugs the webshop uses, comma-separated. Tool → Get Many gives every slug.',
	},
	{
		displayName: 'With Company Registration',
		name: 'withRegistration',
		type: 'boolean',
		default: false,
	},
	{
		displayName: 'With Email',
		name: 'withEmail',
		type: 'boolean',
		default: false,
	},
	{
		displayName: 'With Phone',
		name: 'withPhone',
		type: 'boolean',
		default: false,
	},
];

const simplify = (resource: string, operation: string[]): INodeProperties => ({
	displayName: 'Simplify',
	name: 'simplify',
	type: 'boolean',
	default: true,
	description:
		'Whether to return the main fields only (domain, platform, tools, revenue, contact and more) instead of every field',
	displayOptions: { show: { resource: [resource], operation } },
});

const returnAll = (resource: string, operation: string): INodeProperties[] => [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: { show: { resource: [resource], operation: [operation] } },
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: { show: { resource: [resource], operation: [operation], returnAll: [false] } },
	},
];

export const shopProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['shop'] } },
		options: [
			{
				name: 'Find Lookalikes',
				value: 'lookalikes',
				description: 'Find webshops like your customers that are not in your list',
				action: 'Find lookalike webshops',
			},
			{
				name: 'Get',
				value: 'get',
				description: 'Get everything about one webshop by its domain',
				action: 'Get a webshop',
			},
			{
				name: 'Get History',
				value: 'history',
				description:
					'Get platform periods, tool, agency and range changes, and monthly figures of a webshop. Free of count.',
				action: 'Get the history of a webshop',
			},
			{
				name: 'Lookup',
				value: 'lookup',
				description:
					'Enrich a list of domains: one request per 100 input domains. Unknown domains are queued for a scan.',
				action: 'Look up webshops by domain',
			},
			{
				name: 'Search',
				value: 'search',
				description: 'Search webshops with the filters of Find webshops on storemundi.eu',
				action: 'Search webshops',
			},
		],
		default: 'get',
	},
	{
		displayName: 'Domain',
		name: 'domain',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'example.nl',
		description: 'The domain of the webshop. A URL works too.',
		displayOptions: { show: { resource: ['shop'], operation: ['get', 'history', 'lookup'] } },
	},
	{
		displayName: 'Customer Domains',
		name: 'domains',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'customer1.nl, customer2.de',
		description:
			'Domains of your customers, comma-separated (up to 100), or an array from an expression',
		displayOptions: { show: { resource: ['shop'], operation: ['lookalikes'] } },
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1, maxValue: 50 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: { show: { resource: ['shop'], operation: ['lookalikes'] } },
	},
	{
		displayName: 'Include Unknown Domains',
		name: 'includeUnknown',
		type: 'boolean',
		default: true,
		description:
			'Whether to output an item with the status for each domain StoreMundi does not know (yet), so no lead is lost',
		displayOptions: { show: { resource: ['shop'], operation: ['lookup'] } },
	},
	...returnAll('shop', 'search'),
	{
		displayName: 'Sort By',
		name: 'sort',
		type: 'options',
		default: '',
		options: [
			{ name: 'Best Known First', value: '' },
			{ name: 'Inbound Links', value: 'links' },
			{ name: 'Monthly Visits', value: 'visit' },
			{ name: 'Range Size', value: 'size' },
			{ name: 'Revenue', value: 'revenue' },
			{ name: 'Score', value: 'score' },
		],
		displayOptions: { show: { resource: ['shop'], operation: ['search'] } },
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		options: searchFilters,
		displayOptions: { show: { resource: ['shop'], operation: ['search'] } },
	},
	simplify('shop', ['get', 'lookup', 'search']),
];

export const changeProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['change'] } },
		options: [
			{
				name: 'Get Many',
				value: 'getAll',
				description:
					'Get platform switches, tools added or removed, and agency switches, oldest first. Free of count.',
				action: 'Get many changes',
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Since',
		name: 'since',
		type: 'dateTime',
		default: '',
		description: 'Changes seen from this date on. Empty means the last 7 days.',
		displayOptions: { show: { resource: ['change'], operation: ['getAll'] } },
	},
	...returnAll('change', 'getAll'),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: { resource: ['change'], operation: ['getAll'] } },
		options: [
			{
				displayName: 'Business Changes Only',
				name: 'business',
				type: 'boolean',
				default: false,
				description:
					'Whether to leave out analytics tags, ad pixels and cookie banners, which change with every tag manager edit',
			},
			{
				displayName: 'Country',
				name: 'country',
				type: 'string',
				default: '',
				placeholder: 'NL',
				description: 'One two-letter country code',
			},
			{
				displayName: 'Domain',
				name: 'domain',
				type: 'string',
				default: '',
				placeholder: 'example.nl',
				description: 'Only the changes of this webshop',
			},
			{
				displayName: 'Kind',
				name: 'kind',
				type: 'options',
				default: '',
				options: [
					{ name: 'Agency Switch', value: 'agency_switch' },
					{ name: 'All', value: '' },
					{ name: 'Platform Switch', value: 'platform_switch' },
					{ name: 'Tool Added', value: 'added' },
					{ name: 'Tool Removed', value: 'removed' },
				],
			},
			{
				displayName: 'Tool',
				name: 'tool',
				type: 'string',
				default: '',
				placeholder: 'klaviyo',
				description: 'Only changes to or from this tool slug',
			},
		],
	},
];

export const selectionProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['selection'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				description:
					'Save a set of search filters as a selection (an ICP) to watch. Free of count.',
				action: 'Create a selection',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get your saved selections. Free of count.',
				action: 'Get many selections',
			},
			{
				name: 'Get New Matches',
				value: 'newMatches',
				description:
					'Get the webshops that newly match a selection since the last run: new, gone live, or newly using a tool',
				action: 'Get new matches of a selection',
			},
		],
		default: 'newMatches',
	},
	{
		displayName: 'Name',
		name: 'name',
		type: 'string',
		default: '',
		placeholder: 'Shopify NL with Klaviyo',
		displayOptions: { show: { resource: ['selection'], operation: ['create'] } },
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		options: searchFilters,
		displayOptions: { show: { resource: ['selection'], operation: ['create'] } },
	},
	{
		displayName: 'Selection Name or ID',
		name: 'selectionId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getSelections' },
		required: true,
		default: '',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		displayOptions: { show: { resource: ['selection'], operation: ['newMatches'] } },
	},
	{
		displayName: 'Remember Position',
		name: 'rememberCursor',
		type: 'boolean',
		default: true,
		description:
			'Whether to keep the position between runs of the active workflow, so each run returns only webshops that are new since the run before. Manual test runs do not move the position.',
		displayOptions: { show: { resource: ['selection'], operation: ['newMatches'] } },
	},
	{
		displayName: 'Cursor',
		name: 'cursor',
		type: 'string',
		default: '',
		description:
			'The next_cursor of an earlier call. Empty means since the selection was saved. The output carries the next one.',
		displayOptions: {
			show: { resource: ['selection'], operation: ['newMatches'], rememberCursor: [false] },
		},
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1, maxValue: 1000 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: { show: { resource: ['selection'], operation: ['newMatches'] } },
	},
	simplify('selection', ['newMatches']),
];

export const toolProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['tool'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				description:
					'Get one tool: webshops per country and the tools seen alongside it. Free of count.',
				action: 'Get a tool',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description:
					'Get the tools and platforms StoreMundi detects, with their slugs. Free of count.',
				action: 'Get many tools',
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Tool Slug',
		name: 'slug',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'klaviyo',
		displayOptions: { show: { resource: ['tool'], operation: ['get'] } },
	},
	{
		displayName: 'Country',
		name: 'country',
		type: 'string',
		default: '',
		placeholder: 'NL',
		description: 'One two-letter country code, or empty for all countries',
		displayOptions: { show: { resource: ['tool'] } },
	},
	{
		displayName: 'Category',
		name: 'category',
		type: 'string',
		default: '',
		placeholder: 'email',
		description: 'Only tools of this category, such as payments, reviews or marketing',
		displayOptions: { show: { resource: ['tool'], operation: ['getAll'] } },
	},
];

export const agencyProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['agency'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				description: 'Get one agency and its webshop clients. Free of count.',
				action: 'Get an agency',
			},
			{
				name: 'Get Many',
				value: 'getAll',
				description: 'Get the agencies behind webshops. Free of count.',
				action: 'Get many agencies',
			},
		],
		default: 'getAll',
	},
	{
		displayName: 'Agency Domain',
		name: 'domain',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'agency.nl',
		displayOptions: { show: { resource: ['agency'], operation: ['get'] } },
	},
	{
		displayName: 'Country',
		name: 'country',
		type: 'string',
		default: '',
		placeholder: 'NL',
		description: 'One two-letter country code, or empty for all countries',
		displayOptions: { show: { resource: ['agency'], operation: ['getAll'] } },
	},
];

export const accountProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['account'] } },
		options: [
			{
				name: 'Get',
				value: 'get',
				description: 'Get your plan, limits and the webshops left this month',
				action: 'Get your account',
			},
		],
		default: 'get',
	},
];
