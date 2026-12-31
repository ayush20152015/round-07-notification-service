'use strict';

const { setup, deferred, email } = require('../helpers');
const { PermanentDeliveryError } = require('../../src/providers/errors');

describe('delivery worker', () => {
  test('sends a queued notification through the provider of its type', async () => {
    const { create, get, providers, worker } = setup();
    const { id } = await create(email);
    await worker.tick();
    expect(providers.email.send).toHaveBeenCalledTimes(1);
    expect(providers.sms.send).not.toHaveBeenCalled();
    expect((await get(id)).status).toBe('sent');
  });

  test('stores the message id from the provider', async () => {
    const { create, get, worker } = setup();
    const { id } = await create();
    await worker.tick();
    expect(await get(id)).toMatchObject({ status: 'sent', messageId: 'msg-1', sentAt: '2025-06-01T10:00:00.000Z' });
  });

  test('a notification is "sending" until the provider answers', async () => {
    const { create, get, providers, worker } = setup();
    const answer = deferred();
    providers.sms.send.mockReturnValue(answer.promise);
    const { id } = await create();
    const tick = worker.tick();
    expect((await get(id)).status).toBe('sending');
    answer.resolve({ messageId: 'late' });
    await tick;
    expect((await get(id)).messageId).toBe('late');
  });

  test('overlapping ticks deliver a notification once', async () => {
    const { create, providers, worker } = setup();
    await create();
    await Promise.all([worker.tick(), worker.tick()]);
    expect(providers.sms.send).toHaveBeenCalledTimes(1);
  });

  test('one failing delivery does not affect the others', async () => {
    const { create, get, providers, worker } = setup();
    providers.sms.send.mockRejectedValueOnce(new Error('timeout'));
    const first = await create();
    const second = await create();
    await worker.tick();
    expect((await get(first.id)).status).toBe('retrying');
    expect((await get(second.id)).status).toBe('sent');
  });
});

describe('retries', () => {
  test('a failed delivery is tried again after the delay', async () => {
    const { clock, create, get, providers, worker } = setup();
    providers.sms.send.mockRejectedValueOnce(new Error('timeout'));
    const { id } = await create();
    await worker.tick();
    expect(await get(id)).toMatchObject({ status: 'retrying', nextAttemptAt: '2025-06-01T10:00:01.000Z' });
    clock.time += 999;
    await worker.tick();
    expect(providers.sms.send).toHaveBeenCalledTimes(1);
    clock.time += 1;
    await worker.tick();
    expect((await get(id)).status).toBe('sent');
  });

  test('gives up after the maximum number of attempts', async () => {
    const { clock, create, get, providers, worker } = setup({ maxAttempts: 3 });
    providers.sms.send.mockRejectedValue(new Error('timeout'));
    const { id } = await create();
    for (let round = 0; round < 6; round += 1) {
      await worker.tick();
      clock.time += 60000;
    }
    expect(providers.sms.send).toHaveBeenCalledTimes(3);
    expect(await get(id)).toMatchObject({ status: 'failed', nextAttemptAt: null });
  });

  test('a permanent error is not retried', async () => {
    const { create, get, providers, worker } = setup();
    providers.sms.send.mockRejectedValue(new PermanentDeliveryError('Unknown number'));
    const { id } = await create();
    await worker.tick();
    expect((await get(id)).status).toBe('failed');
  });

  test('the history contains every attempt', async () => {
    const { clock, create, get, providers, worker } = setup();
    providers.sms.send.mockRejectedValueOnce(new Error('timeout')).mockRejectedValueOnce(new Error('busy'));
    const { id } = await create();
    for (let round = 0; round < 3; round += 1) {
      await worker.tick();
      clock.time += 5000;
    }
    expect((await get(id)).attempts.map(({ outcome, error }) => [outcome, error])).toEqual([
      ['failed', 'timeout'], ['failed', 'busy'], ['delivered', null],
    ]);
  });
});
