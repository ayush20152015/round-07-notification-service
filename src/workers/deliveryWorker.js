'use strict';

const { backoffDelay } = require('../utils/backoff');

class DeliveryWorker {
  constructor({ notifications, providers, clock, config }) {
    this.notifications = notifications;
    this.providers = providers;
    this.clock = clock;
    this.config = config;
    this.timer = null;
  }

  start() {
    this.timer = setInterval(() => {
      this.tick().catch((error) => console.error('Delivery worker failed', error));
    }, this.config.pollIntervalMs);
  }

  stop() {
    clearInterval(this.timer);
  }

  /** Sends everything that is due and resolves when each of those deliveries has finished. */
  async tick() {
    const due = this.notifications.findDue(this.clock.now(), this.config.batchSize);
    due.forEach(async (notification) => {
      await this.deliver(notification);
    });
    return due.length;
  }

  async deliver(notification) {
    const startedAt = this.clock.now();
    try {
      const { messageId = null } = this.providers[notification.type].send(notification);
      this.notifications.update(notification.id, {
        status: 'sent',
        sentAt: this.clock.now(),
        messageId,
        nextAttemptAt: null,
        tries: notification.tries + 1,
        attempts: [...notification.attempts, { at: startedAt, outcome: 'delivered', error: null }],
      });
    } catch (error) {
      this.recordFailure(notification, startedAt, error);
    }
  }

  recordFailure(notification, startedAt, error) {
    const tries = notification.tries + 1;
    const giveUp = tries > this.config.maxAttempts;
    this.notifications.update(notification.id, {
      status: giveUp ? 'failed' : 'retrying',
      nextAttemptAt: giveUp ? null : backoffDelay(tries, this.config),
      tries,
      attempts: [{ at: startedAt, outcome: 'failed', error: error.message }],
    });
  }
}

module.exports = DeliveryWorker;
