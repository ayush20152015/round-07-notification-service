'use strict';

const request = require('supertest');
const { createApp } = require('../src/app');

/** An app whose providers accept everything. Tests move the clock and run the worker themselves. */
function setup(config) {
  const clock = { time: Date.parse('2025-06-01T10:00:00.000Z'), now() { return this.time; } };
  const accept = () => ({ send: jest.fn(async () => ({ messageId: 'msg-1' })) });
  const providers = { email: accept(), sms: accept(), push: accept() };
  const app = createApp({ clock, providers, config });
  const api = request(app);
  const { worker } = app.locals;
  const create = async (fields) => (await api.post('/api/notifications').send({ ...sms, ...fields })).body;
  const get = async (id) => (await api.get(`/api/notifications/${id}`)).body;
  return { api, clock, providers, worker, create, get };
}

const sms = { type: 'sms', recipient: '+919800000001', body: 'Your order has shipped' };
const email = { type: 'email', recipient: 'asha@example.com', subject: 'Receipt', body: 'Thank you' };

/** A promise that the test settles by hand. */
function deferred() {
  const result = {};
  result.promise = new Promise((resolve, reject) => Object.assign(result, { resolve, reject }));
  return result;
}

module.exports = { setup, sms, email, deferred };
