'use strict';

const config = require('./config');
const { createApp } = require('./app');

const app = createApp();

app.locals.worker.start();
app.listen(config.port, () => {
  console.log(`Notification API listening on http://localhost:${config.port}`);
});
