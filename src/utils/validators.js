'use strict';

const { badRequest } = require('./errors');

const STATUSES = ['queued', 'sending', 'retrying', 'sent', 'failed', 'cancelled'];

const TYPES = {
  email: { recipient: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, hint: 'an email address', maxBody: 10000 },
  sms: { recipient: /^\+[1-9]\d{7,14}$/, hint: 'a phone number like +919800000000', maxBody: 480 },
  push: { recipient: /^\S{8,200}$/, hint: 'a device token', maxBody: 240 },
};

const isText = (value) => typeof value === 'string' && value.trim() !== '';

function validateNotification({ type, recipient, subject, body, dedupeKey } = {}) {
  if (typeof type !== 'string' || !Object.hasOwn(TYPES, type)) {
    throw badRequest(`type must be one of ${Object.keys(TYPES).join(', ')}`);
  }
  const rules = TYPES[type];
  if (!recipient) {
    throw badRequest(`recipient must be ${rules.hint}`);
  }
  if (type === 'email' && !isText(subject)) throw badRequest('subject is required for an email');
  if (!isText(body)) {
    throw badRequest(`body is required and can have at most ${rules.maxBody} characters`);
  }
  if (dedupeKey !== undefined && !isText(dedupeKey)) throw badRequest('dedupeKey must be text');
  return { type, recipient, subject: type === 'email' ? subject : null, body, dedupeKey: dedupeKey ?? null };
}

function validateFilters({ status, type }) {
  if (status !== undefined && !STATUSES.includes(status)) throw badRequest(`status must be one of ${STATUSES.join(', ')}`);
  if (type !== undefined && !Object.hasOwn(TYPES, type)) {
    throw badRequest(`type must be one of ${Object.keys(TYPES).join(', ')}`);
  }
  return { status, type };
}

module.exports = { validateNotification, validateFilters, STATUSES };
