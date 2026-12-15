import { createHmac, timingSafeEqual } from 'crypto';
import type {
	IDataObject,
	IHookFunctions,
	ILoadOptionsFunctions,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { storeMundiApiRequest } from '../StoreMundi/GenericFunctions';

/** A delivery older than this is refused, so a captured request cannot be replayed later. */
const TOLERANCE_SECONDS = 600;

/**
 * Check the StoreMundi-Signature header: `t=<unix seconds>,v1=<HMAC-SHA256 hex of "<t>.<raw body>">`, like Stripe's.
 * Exported for the tests.
 */
export function verifySignature(
	secret: string,
	header: string,
	rawBody: string,
	nowSeconds: number,
): boolean {
	const parts: Record<string, string> = {};
	for (const piece of String(header).split(',')) {
		const at = piece.indexOf('=');
		if (at > 0) parts[piece.slice(0, at).trim()] = piece.slice(at + 1).trim();
	}
	const t = Number(parts.t);
	if (!Number.isFinite(t) || !parts.v1 || Math.abs(nowSeconds - t) > TOLERANCE_SECONDS)
		return false;
	const expected = createHmac('sha256', secret).update(`${parts.t}.${rawBody}`).digest('hex');
	const a = Buffer.from(expected, 'hex');
	const b = Buffer.from(parts.v1, 'hex');
	return a.length === b.length && timingSafeEqual(a, b);
}

export class StoreMundiTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'StoreMundi Trigger',
		name: 'storeMundiTrigger',
		icon: { light: 'file:storemundi.svg', dark: 'file:storemundi.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{"Selection: " + $parameter["selectionId"]}}',
		description:
			'Starts the workflow when a webshop in one of your StoreMundi selections switches platform, tool or agency, goes live or starts ads',
		defaults: { name: 'StoreMundi Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'storeMundiApi', required: true }],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName:
					'Webhooks are part of the StoreMundi Pro and Business plans. On other plans, use a Schedule Trigger with the StoreMundi node: Selection → Get New Matches, or Change → Get Many.',
				name: 'planNotice',
				type: 'notice',
				default: '',
			},
			{
				displayName: 'Selection Name or ID',
				name: 'selectionId',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getSelections' },
				required: true,
				default: '',
				description:
					'The saved selection to watch. Save one on storemundi.eu or with the StoreMundi node (Selection → Create). Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
			{
				displayName: 'Events',
				name: 'kinds',
				type: 'multiOptions',
				required: true,
				default: [
					'platform_switch',
					'added',
					'removed',
					'agency_switch',
					'went_live',
					'ads_started',
				],
				options: [
					{ name: 'Ads Started', value: 'ads_started' },
					{ name: 'Agency Switch', value: 'agency_switch' },
					{ name: 'Platform Switch', value: 'platform_switch' },
					{ name: 'Tool Added', value: 'added' },
					{ name: 'Tool Removed', value: 'removed' },
					{ name: 'Went Live', value: 'went_live' },
				],
			},
			{
				displayName: 'Output',
				name: 'output',
				type: 'options',
				default: 'events',
				options: [
					{
						name: 'One Item per Event',
						value: 'events',
						description: 'Each change in the delivery is its own item, with the selection added',
					},
					{
						name: 'One Item per Delivery',
						value: 'delivery',
						description: 'The delivery as StoreMundi sends it, with up to 100 events',
					},
				],
			},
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

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				if (!data.webhookId) return false;
				const url = this.getNodeWebhookUrl('default');
				const body = await storeMundiApiRequest.call(this, 'GET', '/api/v1/webhooks/');
				const found = ((body.webhooks as IDataObject[]) ?? []).find((w) => w.id === data.webhookId);
				if (
					found &&
					found.url === new URL(String(url)).href &&
					found.selection_id === this.getNodeParameter('selectionId')
				)
					return true;
				// Gone, or its address or selection changed: forget it so create() registers a fresh one.
				if (found)
					await storeMundiApiRequest.call(
						this,
						'DELETE',
						`/api/v1/webhooks/${encodeURIComponent(String(found.id))}/`,
					);
				delete data.webhookId;
				delete data.secret;
				return false;
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const url = this.getNodeWebhookUrl('default') as string;
				if (!/^https:\/\//.test(url) || /localhost|127\.0\.0\.1/.test(url)) {
					throw new NodeOperationError(
						this.getNode(),
						`StoreMundi only delivers to a public https address, and this n8n's webhook address is ${url}. Set WEBHOOK_URL on your n8n to its public https address, or use n8n Cloud.`,
					);
				}
				const body = await storeMundiApiRequest.call(this, 'POST', '/api/v1/webhooks/', {
					selection_id: this.getNodeParameter('selectionId') as string,
					url,
					kinds: this.getNodeParameter('kinds') as string[],
				});
				const webhook = body.webhook as IDataObject | undefined;
				if (!webhook?.id || !body.secret) return false;
				const data = this.getWorkflowStaticData('node');
				data.webhookId = webhook.id;
				data.secret = body.secret;
				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				if (data.webhookId) {
					try {
						await storeMundiApiRequest.call(
							this,
							'DELETE',
							`/api/v1/webhooks/${encodeURIComponent(String(data.webhookId))}/`,
						);
					} catch (error) {
						// Already deleted on the account page, most likely: nothing left to remove.
						this.logger.warn(
							`StoreMundi webhook ${String(data.webhookId)} could not be deleted: ${(error as Error).message}`,
						);
					}
				}
				delete data.webhookId;
				delete data.secret;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const req = this.getRequestObject();
		const res = this.getResponseObject();
		const secret = this.getWorkflowStaticData('node').secret as string | undefined;
		const raw = (req as unknown as { rawBody?: Buffer }).rawBody;
		const rawBody = raw ? raw.toString('utf8') : JSON.stringify(req.body ?? {});
		const header = (this.getHeaderData() as IDataObject)['storemundi-signature'] as
			| string
			| undefined;
		if (
			!secret ||
			!header ||
			!verifySignature(secret, header, rawBody, Math.floor(Date.now() / 1000))
		) {
			res.status(401).json({ error: 'Invalid StoreMundi signature' });
			return { noWebhookResponse: true };
		}
		const delivery = this.getBodyData() as IDataObject;
		if (this.getNodeParameter('output', 'events') === 'delivery') {
			return { workflowData: [this.helpers.returnJsonArray([delivery])] };
		}
		const selection = delivery.selection as IDataObject | undefined;
		const events = ((delivery.events as IDataObject[]) ?? []).map((event) => ({
			...event,
			delivery_id: delivery.id,
			selection_id: selection?.id,
			selection_name: selection?.name,
		}));
		if (!events.length) return {};
		return { workflowData: [this.helpers.returnJsonArray(events)] };
	}
}
