'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const { InfiniAnalyticsApi } = require('../dist/credentials/InfiniAnalyticsApi.credentials.js');
const { resolveWithCredentials } = require('./helpers');

const { request } = new InfiniAnalyticsApi().test;
const address = (credentials) =>
	`${resolveWithCredentials(request.baseURL ?? '', credentials)}${resolveWithCredentials(request.url, credentials)}`;

test('the credential test only asks who the token belongs to, and registers no event', () => {
	assert.equal(request.method ?? 'GET', 'GET');
	assert.equal(request.body, undefined);
	assert.equal(address({ token: 'test-token' }), 'https://api.analytics.infini.es/v1/ping/');
});

test('the credential test goes to the address of the credential', () => {
	assert.equal(address({ baseUrl: 'http://127.0.0.1:8033' }), 'http://127.0.0.1:8033/v1/ping/');
	assert.equal(address({ baseUrl: 'http://127.0.0.1:8033/' }), 'http://127.0.0.1:8033/v1/ping/');
});

test('an empty address is the public one', () => {
	for (const baseUrl of ['', ' ']) {
		assert.equal(address({ baseUrl }), 'https://api.analytics.infini.es/v1/ping/');
	}
});
