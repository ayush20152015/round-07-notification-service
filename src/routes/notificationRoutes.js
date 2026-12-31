'use strict';

const { Router } = require('express');
const createNotificationController = require('../controllers/notificationController');

module.exports = (notificationService) => {
  const router = Router();
  const controller = createNotificationController(notificationService);
  router.post('/', controller.create);
  router.get('/', controller.list);
  router.get('/stats', controller.stats);
  router.get('/:id', controller.get);
  router.post('/:id/cancel', controller.cancel);
  return router;
};
