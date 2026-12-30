'use strict';

const { Workflow } = require('n8n-workflow');
const { InfiniAnalytics } = require('../dist/nodes/InfiniAnalytics/InfiniAnalytics.node.js');

const AUTOMATION_ID = '3f0c1b52-6f0e-4a53-9a57-0c6f3f1a2b4d';

/** Runs the node with a double of n8n that never opens a connection: it keeps each request and answers `respond`. */
async function runNode({ items = [{ json: {} }], parameters = {}, credentials = {}, continueOnFail = false, typeVersion = 1.1, respond }) {
	const requests = [];
	const hints = [];
	const values = {
		eventType: 'EVENT',
		automationId: AUTOMATION_ID,
		executionId: 'run-1',
		description: 'A step',
		...parameters,
	};
	const context = {
		getInputData: () => items,
		getNodeParameter: (name, _index, fallback) => values[name] ?? fallback,
		getCredentials: async () => {
			if (!credentials) throw new Error('Node does not have any credentials set');
			return { token: 'test-token', ...credentials };
		},
		getNode: () => ({ name: 'Infini Analytics', type: 'infiniAnalytics', typeVersion, parameters: {} }),
		addExecutionHints: (hint) => hints.push(hint),
		continueOnFail: () => continueOnFail,
		helpers: {
			async httpRequestWithAuthentication(credentialType, options) {
				requests.push({ credentialType, ...options });
				return respond ? respond(options) : { registered: true };
			},
		},
	};
	const output = await new InfiniAnalytics().execute.call(context);
	return { hints, output: output[0], requests };
}

/** The value of a credential expression, resolved by n8n itself. */
function resolveWithCredentials(value, credentials) {
	const node = { id: '1', name: 'Test', type: 'test', typeVersion: 1, position: [0, 0], parameters: {} };
	const workflow = new Workflow({
		nodes: [node],
		connections: {},
		active: false,
		nodeTypes: { getByName: () => undefined, getByNameAndVersion: () => undefined, getKnownTypes: () => ({}) },
	});
	return workflow.expression.getSimpleParameterValue(node, value, 'internal', { $credentials: credentials });
}

module.exports = { AUTOMATION_ID, resolveWithCredentials, runNode };
