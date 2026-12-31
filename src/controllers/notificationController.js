'use strict';

module.exports = (notificationService) => ({
  create(req, res) {
    const { notification, created } = notificationService.create(req.body);
    res.status(created ? 202 : 200).json(notification);
  },

  list(req, res) {
    res.json({ data: notificationService.list(req.query) });
  },

  stats(req, res) {
    res.json(notificationService.stats());
  },

  get(req, res) {
    res.json(notificationService.get(req.params.id));
  },

  cancel(req, res) {
    res.json(notificationService.cancel(req.params.id));
  },
});
