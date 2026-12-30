import {
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	JsonObject,
	NodeApiError,
	NodeConnectionTypes,
} from 'n8n-workflow';
import { DEFAULT_BASE_URL } from '../../credentials/InfiniAnalyticsApi.credentials';
import { properties } from './InfiniAnalyticsProperties';

export class InfiniAnalytics implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Infini Analytics',
		name: 'infiniAnalytics',
		icon: 'file:logo_infini.svg',
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["eventType"]}}',
		description: 'Monitor and debug your automation runs in Infini Analytics. https://analytics.infini.es/',
		defaults: { name: 'Infini Analytics' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		properties,
		credentials: [
			{
				name: 'infiniAnalyticsApi',
				required: true,
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			const eventType = this.getNodeParameter('eventType', i);

			const body: { [key: string]: unknown } = {
				automation_id: this.getNodeParameter('automationId', i),
				execution_id: this.getNodeParameter('executionId', i),
				event: eventType,
				description: this.getNodeParameter('description', i),
			};

			if (eventType === 'ERROR') {
				body.error_id = this.getNodeParameter('errorId', i);
				body.error_description = this.getNodeParameter('errorDescription', i);
			}

			try {
				const { baseUrl } = await this.getCredentials('infiniAnalyticsApi', i);
				// Credentials saved before the field existed have no address.
				const apiUrl = (((baseUrl as string) ?? '').trim() || DEFAULT_BASE_URL).replace(/\/+$/, '');
				const response = await this.helpers.httpRequestWithAuthentication.call(
					this,
					'infiniAnalyticsApi',
					{
						method: 'POST',
						url: `${apiUrl}/v1/register/`,
						headers: {
							'Content-Type': 'application/json',
						},
						body,
						json: true,
					},
				);

				returnData.push({ json: (response as JsonObject) ?? {}, pairedItem: i });
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: i });
					continue;
				}
				throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
