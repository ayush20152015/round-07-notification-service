'use strict';

const { validateNotification } = require('../../src/utils/validators');
const { email, sms } = require('../helpers');

describe('validateNotification', () => {
  test('an email needs a subject', () => {
    expect(() => validateNotification({ ...email, subject: undefined })).toThrow(/subject/);
  });

  test('a text message needs a complete phone number', () => {
    expect(() => validateNotification({ ...sms, recipient: '98000' })).toThrow(/recipient/);
  });

  test('unknown types are rejected', () => {
    expect(() => validateNotification({ ...sms, type: 'fax' })).toThrow(/type/);
  });
});
