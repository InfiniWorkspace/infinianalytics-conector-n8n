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

/** From this version, a failure of Infini Analytics does not stop the workflow. Nodes added before keep theirs. */
const KEEPS_GOING_SINCE = 1.1;
const TIMEOUT_MS = 10_000;

export class InfiniAnalytics implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Infini Analytics',
		name: 'infiniAnalytics',
		icon: 'file:logo_infini.svg',
		group: ['transform'],
		version: [1, 1.1],
		defaultVersion: 1.1,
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
		const keepsGoing = this.getNode().typeVersion >= KEEPS_GOING_SINCE;
		let noAnswer: string | undefined;

		for (let i = 0; i < items.length; i++) {
			// The wait is for the whole node: with many items, one per item would hold the workflow for minutes.
			if (noAnswer !== undefined) {
				returnData.push({ json: { error: noAnswer }, pairedItem: i });
				continue;
			}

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
						...(keepsGoing && { timeout: TIMEOUT_MS }),
					},
				);

				returnData.push({ json: (response as JsonObject) ?? {}, pairedItem: i });
			} catch (error) {
				const stops = !keepsGoing || (this.getNodeParameter('stopOnFailure', i, false) as boolean);
				if (stops && !this.continueOnFail()) {
					throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
				}

				const { message } = error as Error;
				returnData.push({ json: { error: message }, pairedItem: i });
				const answered = /^\d{3}$/.test(String((error as JsonObject).httpCode));
				if (keepsGoing && !answered) noAnswer = message;
			}
		}

		const failed = returnData.find(({ json }) => json.error !== undefined);
		if (keepsGoing && failed) {
			// Missing in old versions of n8n, where the output is the only notice.
			this.addExecutionHints?.({
				message: `Infini Analytics did not register every event: ${failed.json.error}`,
				type: 'warning',
				location: 'outputPane',
			});
		}

		return [returnData];
	}
}
