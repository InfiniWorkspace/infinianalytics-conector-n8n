import type { IAuthenticateGeneric, ICredentialTestRequest, ICredentialType, INodeProperties } from 'n8n-workflow';

export const DEFAULT_BASE_URL = 'https://api.analytics.infini.es';

export class InfiniAnalyticsApi implements ICredentialType {
	name = 'infiniAnalyticsApi';
	displayName = 'Infini Analytics API';
	icon = 'file:logo_infini.svg' as ICredentialType['icon'];
	documentationUrl = 'https://analytics.infini.es';

	properties: INodeProperties[] = [
		{
			displayName: 'Bearer Token',
			name: 'token',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
		},
		{
			displayName: 'API URL',
			name: 'baseUrl',
			type: 'string',
			default: DEFAULT_BASE_URL,
			description: 'Address of the Infini Analytics API. Leave it as it is unless you use another environment.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				token: '={{$credentials?.token}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			method: 'GET',
			// Only says who the token belongs to: it registers no event.
			baseURL: `={{ (($credentials?.baseUrl || '').trim() || '${DEFAULT_BASE_URL}').replace(/\\/+$/, '') }}`,
			url: '/v1/ping/',
		},
	};
}
