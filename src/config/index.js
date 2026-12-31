'use strict';

require('dotenv').config({ quiet: true });

module.exports = {
  port: Number(process.env.PORT) || 3007,
  maxAttempts: 5,
  baseDelayMs: 1000,
  maxDelayMs: 10000,
  batchSize: 20,
  pollIntervalMs: 250,
};
