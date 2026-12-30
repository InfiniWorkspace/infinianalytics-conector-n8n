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

const down = () => {
	throw Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' });
};

const refused = () => {
	throw Object.assign(new Error('Unauthorized'), { httpCode: '401' });
};

test('if the API fails, the workflow goes on, with the reason in the output and a notice in the editor', async () => {
	for (const respond of [down, refused]) {
		const { hints, output } = await runNode({ respond });
		assert.deepEqual(Object.keys(output[0].json), ['error']);
		assert.equal(hints.length, 1);
		assert.match(hints[0].message, new RegExp(output[0].json.error));
	}
});

test('it waits 10 seconds at most, also with many items', async () => {
	const { output, requests } = await runNode({ items: [{ json: {} }, { json: {} }, { json: {} }], respond: down });
	assert.equal(requests.length, 1);
	assert.equal(requests[0].timeout, 10000);
	assert.deepEqual(output.map((item) => item.pairedItem), [0, 1, 2]);
	assert.ok(output.every((item) => item.json.error === 'connect ECONNREFUSED'));
});

test('an event that the API rejects does not prevent the next ones', async () => {
	let calls = 0;
	const { output } = await runNode({
		items: [{ json: {} }, { json: {} }],
		respond: () => (calls++ === 0 ? refused() : { registered: true }),
	});
	assert.deepEqual(output.map((item) => item.json), [{ error: 'Unauthorized' }, { registered: true }]);
});

test('with everything registered there is no notice', async () => {
	assert.deepEqual((await runNode({})).hints, []);
});

test('who prefers to stop can choose it', async () => {
	await assert.rejects(runNode({ parameters: { stopOnFailure: true }, respond: down }), { name: 'NodeApiError' });
});

test('a node added before version 1.1 behaves as it did', async () => {
	await assert.rejects(runNode({ typeVersion: 1, respond: down }), { name: 'NodeApiError' });

	const { hints, requests } = await runNode({ typeVersion: 1, items: [{ json: {} }, { json: {} }], continueOnFail: true, respond: down });
	assert.equal(requests.length, 2);
	assert.ok(!('timeout' in requests[0]));
	assert.deepEqual(hints, []);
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
