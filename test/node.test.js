'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const { AUTOMATION_ID, runNode } = require('./helpers');

const PUBLIC_ADDRESS = 'https://api.analytics.infini.es/v1/register/';

test('a credential saved before the address existed still sends to the public API', async () => {
	const { requests } = await runNode({});
	assert.equal(requests[0].url, PUBLIC_ADDRESS);
	assert.equal(requests[0].credentialType, 'infiniAnalyticsApi');
});

test('events go to the address of the credential, with or without a slash at the end', async () => {
	for (const baseUrl of ['http://127.0.0.1:8033', 'http://127.0.0.1:8033/']) {
		const { requests } = await runNode({ credentials: { baseUrl } });
		assert.equal(requests[0].url, 'http://127.0.0.1:8033/v1/register/');
	}
});

test('an empty address is the public one', async () => {
	const { requests } = await runNode({ credentials: { baseUrl: ' ' } });
	assert.equal(requests[0].url, PUBLIC_ADDRESS);
});

test('one event per item, and the fields of the error only in an error', async () => {
	const { output, requests } = await runNode({ items: [{ json: {} }, { json: {} }] });
	assert.equal(requests.length, 2);
	assert.deepEqual(output.map((item) => item.pairedItem), [0, 1]);
	assert.deepEqual(requests[0].body, {
		automation_id: AUTOMATION_ID,
		execution_id: 'run-1',
		event: 'EVENT',
		description: 'A step',
	});

	const failed = await runNode({
		parameters: { eventType: 'ERROR', errorId: 'e0001', errorDescription: 'It broke' },
	});
	assert.equal(failed.requests[0].body.error_id, 'e0001');
	assert.equal(failed.requests[0].body.error_description, 'It broke');
});

// What happens today when Infini Analytics does not answer. Changing it is a decision about the workflows of the
// customers, so these two say it out loud.
const down = () => {
	throw Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' });
};

test('if the API fails, the node stops the workflow', async () => {
	await assert.rejects(runNode({ respond: down }), { name: 'NodeApiError' });
});

test('if the API fails and the node is set to continue, the workflow goes on with the error as data', async () => {
	const { output } = await runNode({ continueOnFail: true, respond: down });
	assert.deepEqual(output, [{ json: { error: 'connect ECONNREFUSED' }, pairedItem: 0 }]);
});

test('without a credential, a node set to continue does not stop the workflow either', async () => {
	const { output, requests } = await runNode({ continueOnFail: true, credentials: null });
	assert.equal(requests.length, 0);
	assert.deepEqual(output, [{ json: { error: 'Node does not have any credentials set' }, pairedItem: 0 }]);
});
