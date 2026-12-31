'use strict';

const FINISHED = ['sent', 'failed'];

class NotificationRepository {
  constructor() {
    this.notifications = new Map();
    this.sequence = 0;
  }

  insert(fields) {
    this.sequence += 1;
    const notification = { id: `ntf_${this.sequence}`, ...fields };
    this.notifications.set(notification.id, structuredClone(notification));
    return notification;
  }

  update(id, changes) {
    const updated = { ...this.notifications.get(id), ...structuredClone(changes) };
    this.notifications.set(id, updated);
    return structuredClone(updated);
  }

  findById(id) {
    const notification = this.notifications.get(id);
    return notification ? structuredClone(notification) : null;
  }

  findByDedupeKey(dedupeKey) {
    return this.findAll().find((notification) => notification.dedupeKey === dedupeKey) || null;
  }

  /** Newest first. */
  findAll() {
    return [...this.notifications.values()].reverse().map((notification) => structuredClone(notification));
  }

  /** Notifications that should be sent now, those that have waited longest first. */
  findDue(now, limit) {
    return [...this.notifications.values()]
      .filter((notification) => !FINISHED.includes(notification.status) && notification.nextAttemptAt <= now)
      .sort((a, b) => a.nextAttemptAt - b.nextAttemptAt)
      .slice(0, limit)
      .map((notification) => structuredClone(notification));
  }
}

module.exports = NotificationRepository;
