'use strict';

const { backoffDelay } = require('../../src/utils/backoff');

describe('backoffDelay', () => {
  const config = { baseDelayMs: 1000, maxDelayMs: 10000 };

  test('the first retry waits for the base delay', () => {
    expect(backoffDelay(1, config)).toBe(1000);
  });

  test('every further retry waits twice as long', () => {
    expect([2, 3, 4].map((attempt) => backoffDelay(attempt, config))).toEqual([2000, 4000, 8000]);
  });

  test('the delay has a maximum', () => {
    expect(backoffDelay(12, config)).toBe(10000);
  });
});
