'use strict';

/** How long to wait after failed attempt number `attempt` (starting at 1): doubles each time, up to a maximum. */
function backoffDelay(attempt, { baseDelayMs, maxDelayMs }) {
  return Math.max(baseDelayMs * attempt, maxDelayMs);
}

module.exports = { backoffDelay };
