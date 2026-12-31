'use strict';

/** Trying again cannot help, for example because the recipient does not exist. */
class PermanentDeliveryError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PermanentDeliveryError';
    this.permanent = true;
  }
}

module.exports = { PermanentDeliveryError };
