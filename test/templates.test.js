'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');

const HOUR = 60 * 60 * 1000;

const findNode = (template, name) =>
	JSON.parse(readFileSync(join(__dirname, '..', 'templates', `${template}.json`), 'utf8')).nodes.find(
		(node) => node.name === name,
	);

/** Runs "Find late workflows" with the runs that the n8n API would answer. */
function findLate(runs, memory = {}) {
	const { jsCode } = findNode('alert-when-workflows-stop-running', 'Find late workflows').parameters;
	const watched = [{ json: { workflow_id: 'w1', name: 'Daily report', max_hours: 25 } }];
	const run = new Function('$input', '$', '$getWorkflowStaticData', jsCode);
	const input = { all: () => runs.map((json) => ({ json })) };
	return run(input, () => ({ all: () => watched }), () => memory)[0].json;
}

const runOf = (mode, hoursAgo) => ({
	workflowId: 'w1',
	mode,
	startedAt: new Date(Date.now() - hoursAgo * HOUR).toISOString(),
});

test('a workflow that ran on schedule within its limit is not late', () => {
	assert.equal(findLate([runOf('trigger', 3)]).late, 0);
});

test('a workflow whose last run is older than its limit is late', () => {
	const result = findLate([runOf('trigger', 30)]);
	assert.equal(result.late, 1);
	assert.match(result.message, /last successful run 30 hours ago, the limit is 25/);
});

test('a run by hand does not hide that the schedule stopped', () => {
	assert.equal(findLate([runOf('manual', 1), runOf('trigger', 30)]).late, 1);
});

test('the run of its own Error Trigger does not count: n8n saves it as successful when the workflow fails', () => {
	assert.equal(findLate([runOf('error', 1), runOf('trigger', 30)]).late, 1);
});

test('the same silence is notified once a day', () => {
	const memory = {};
	assert.equal(findLate([], memory).notify, true);
	assert.equal(findLate([], memory).notify, false);
});
