import { INodeProperties } from 'n8n-workflow';

export const properties: INodeProperties[] = [
	{
		displayName: 'Event Type',
		name: 'eventType',
		type: 'options',
		options: [
			{ name: 'End', value: 'END', description: 'Register the end of an automation run' },
			{ name: 'Error', value: 'ERROR', description: 'Register an error during execution' },
			{ name: 'Event', value: 'EVENT', description: 'Register an intermediate event during execution' },
			{ name: 'Start', value: 'START', description: 'Register the start of an automation run' },
			{ name: 'Warning', value: 'WARNING', description: 'Register a warning during execution' },
		],
		default: 'EVENT',
		required: true,
		description: 'The type of event to register in Infini Analytics',
	},
	{
		displayName: 'Automation ID',
		name: 'automationId',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. 3f0c1b52-6f0e-4a53-9a57-0c6f3f1a2b4d',
		description: 'The ID of the automation, copied from its page in Infini Analytics',
	},
	{
		displayName: 'Execution ID',
		name: 'executionId',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. 1024',
		description: 'Groups the events of one run. Use the same value in all the Infini Analytics nodes of the workflow: the execution ID of n8n is a good one.',
	},
	{
		displayName: 'Description',
		name: 'description',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'e.g. Processing completed successfully',
		description: 'A human-readable description of the event being registered',
	},
	{
		displayName: 'Error ID',
		name: 'errorId',
		type: 'string',
		default: '',
		required: true,
		displayOptions: {
			show: {
				eventType: ['ERROR'],
			},
		},
		placeholder: 'e.g. e0001',
		description: 'A short code identifying the error',
	},
	{
		displayName: 'Error Description',
		name: 'errorDescription',
		type: 'string',
		default: '',
		required: true,
		displayOptions: {
			show: {
				eventType: ['ERROR'],
			},
		},
		placeholder: 'e.g. TypeError: Cannot read property of undefined',
		description: 'A detailed description of the error, normally provided by the language or platform of the automation',
	},
	{
		displayName: 'Stop Workflow if Not Registered',
		name: 'stopOnFailure',
		type: 'boolean',
		default: false,
		displayOptions: {
			show: {
				'@version': [{ _cnd: { gte: 1.1 } }],
			},
		},
		description: 'Whether to stop the workflow when Infini Analytics cannot register the event. If off, the workflow goes on, also with On Error in Stop Workflow, and the output has the reason.',
	},
];