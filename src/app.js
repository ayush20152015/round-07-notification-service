'use strict';

const express = require('express');
const defaults = require('./config');
const NotificationRepository = require('./repositories/notificationRepository');
const NotificationService = require('./services/notificationService');
const DeliveryWorker = require('./workers/deliveryWorker');
const createProviders = require('./providers');
const createNotificationRoutes = require('./routes/notificationRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

/**
 * providers: { email, sms, push }, each { send(notification) } resolving to { messageId }.
 * clock: { now() } in milliseconds.
 * The delivery worker is available as app.locals.worker. It does nothing until tick() or start() is called.
 */
function createApp({ providers = createProviders(), clock = Date, config: overrides = {} } = {}) {
  const config = { ...defaults, ...overrides };
  const notifications = new NotificationRepository();
  const notificationService = new NotificationService({ notifications, clock });

  const app = express();
  app.locals.worker = new DeliveryWorker({ notifications, providers, clock, config });
  app.use(express.json());
  app.get('/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/notifications', createNotificationRoutes(notificationService));
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
