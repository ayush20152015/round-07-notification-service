'use strict';

const { conflict, notFound } = require('../utils/errors');
const { validateFilters, validateNotification } = require('../utils/validators');

const toIso = (time) => (time === null ? null : new Date(time).toISOString());

function toView({ tries, ...notification }) {
  return {
    ...notification,
    createdAt: toIso(notification.createdAt),
    nextAttemptAt: toIso(notification.nextAttemptAt),
    sentAt: toIso(notification.sentAt),
    attempts: notification.attempts.map((attempt) => ({ ...attempt, at: toIso(attempt.at) })),
  };
}

class NotificationService {
  constructor({ notifications, clock }) {
    this.notifications = notifications;
    this.clock = clock;
  }

  /** Returns { notification, created }. A known dedupeKey gives the earlier notification. */
  create(input) {
    const fields = validateNotification(input);
    const now = this.clock.now();
    const notification = this.notifications.insert({
      ...fields, status: 'queued', messageId: null, attempts: [], tries: 0, createdAt: now, nextAttemptAt: now, sentAt: null,
    });
    return { notification: toView(notification), created: true };
  }

  find(id) {
    const notification = this.notifications.findById(id);
    if (!notification) throw notFound(`Notification ${id} does not exist`);
    return notification;
  }

  get(id) {
    return toView(this.find(id));
  }

  list(query) {
    const { status, type } = validateFilters(query);
    return this.notifications
      .findAll()
      .filter((notification) => status === undefined || notification.status === status)
      .filter((notification) => type === undefined || notification.type === type)
      .map(toView);
  }

  stats() {
    const counts = {};
    this.notifications.findAll().forEach(({ status }) => { counts[status] = (counts[status] || 0) + 1; });
    return counts;
  }

  cancel(id) {
    const { status } = this.find(id);
    if (status === 'cancelled') {
      throw conflict(`A ${status} notification cannot be cancelled`, 'INVALID_STATE');
    }
    return toView(this.notifications.update(id, { status: 'cancelled', nextAttemptAt: null }));
  }
}

module.exports = NotificationService;
