'use strict';

const { PermanentDeliveryError } = require('./errors');

const wait = (milliseconds) => new Promise((resolve) => { setTimeout(resolve, milliseconds); });

/**
 * Providers for local use. Nothing leaves this computer. A recipient containing "invalid" is refused for good,
 * and one containing "flaky" fails every other time.
 */
module.exports = function createProviders({ delay = 40 } = {}) {
  let sequence = 0;
  let flakyCalls = 0;
  const create = (type) => ({
    async send({ recipient }) {
      await wait(delay);
      if (recipient.includes('invalid')) throw new PermanentDeliveryError('Recipient does not exist');
      if (recipient.includes('flaky')) {
        flakyCalls += 1;
        if (flakyCalls % 2 === 1) throw new Error('Provider timed out');
      }
      sequence += 1;
      return { messageId: `${type}-${sequence}` };
    },
  });
  return { email: create('email'), sms: create('sms'), push: create('push') };
};
