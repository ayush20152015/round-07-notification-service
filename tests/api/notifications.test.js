'use strict';

const { setup, sms, email } = require('../helpers');

describe('POST /api/notifications', () => {
  test('accepts a notification for delivery', async () => {
    const response = await setup().api.post('/api/notifications').send(email);
    expect(response.status).toBe(202);
    expect(response.body).toMatchObject({ ...email, status: 'queued', attempts: [], sentAt: null });
  });

  test('does not send anything during the request', async () => {
    const { create, providers } = setup();
    await create();
    expect(providers.sms.send).not.toHaveBeenCalled();
  });

  test('rejects a notification without a body', async () => {
    const response = await setup().api.post('/api/notifications').send({ ...sms, body: '' });
    expect(response.status).toBe(400);
  });

  test('the same dedupe key gives the same notification', async () => {
    const { api, create } = setup();
    const first = await create({ dedupeKey: 'order-7-shipped' });
    const response = await api.post('/api/notifications').send({ ...sms, dedupeKey: 'order-7-shipped' });
    expect(response.status).toBe(200);
    expect(response.body.id).toBe(first.id);
  });
});

describe('reading notifications', () => {
  test('lists the newest first and filters by type', async () => {
    const { api, create } = setup();
    const first = await create();
    await create(email);
    const third = await create();
    const { body } = await api.get('/api/notifications?type=sms');
    expect(body.data.map(({ id }) => id)).toEqual([third.id, first.id]);
  });

  test('rejects an unknown status filter', async () => {
    expect((await setup().api.get('/api/notifications?status=lost')).status).toBe(400);
  });

  test('statistics contain every status', async () => {
    const { api, create, worker } = setup();
    await create();
    await worker.tick();
    await create();
    expect((await api.get('/api/notifications/stats')).body).toEqual({
      queued: 1, sending: 0, retrying: 0, sent: 1, failed: 0, cancelled: 0,
    });
  });

  test('an unknown notification answers 404', async () => {
    expect((await setup().api.get('/api/notifications/ntf_404')).status).toBe(404);
  });
});

describe('managing notifications', () => {
  test('a failed notification can be queued again', async () => {
    const { api, create, get, providers, worker } = setup({ maxAttempts: 1 });
    providers.sms.send.mockRejectedValueOnce(new Error('timeout'));
    const { id } = await create();
    await worker.tick();
    const response = await api.post(`/api/notifications/${id}/retry`);
    expect(response.status).toBe(202);
    expect(response.body.status).toBe('queued');
    await worker.tick();
    expect((await get(id)).status).toBe('sent');
  });

  test('a cancelled notification is not sent', async () => {
    const { api, create, get, providers, worker } = setup();
    const { id } = await create();
    expect((await api.post(`/api/notifications/${id}/cancel`)).body.status).toBe('cancelled');
    await worker.tick();
    expect(providers.sms.send).not.toHaveBeenCalled();
    expect((await get(id)).status).toBe('cancelled');
  });

  test('a sent notification cannot be cancelled', async () => {
    const { api, create, worker } = setup();
    const { id } = await create();
    await worker.tick();
    expect((await api.post(`/api/notifications/${id}/cancel`)).status).toBe(409);
  });
});
