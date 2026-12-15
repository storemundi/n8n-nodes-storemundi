import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class StoreMundiApi implements ICredentialType {
	name = 'storeMundiApi';

	displayName = 'StoreMundi API';

	icon: Icon = {
		light: 'file:../nodes/StoreMundi/storemundi.svg',
		dark: 'file:../nodes/StoreMundi/storemundi.dark.svg',
	};

	documentationUrl = 'https://storemundi.eu/api-docs/';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			placeholder: 'sr_...',
			description:
				'Make a key on storemundi.eu under Account → API. No plan yet? The free 7-day trial includes API access.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://storemundi.eu',
			url: '/api/v1/account/',
			method: 'GET',
		},
	};
}
