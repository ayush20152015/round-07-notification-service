# Notification service

## Overview

Other teams send their emails, text messages and push notifications through this service. A request only puts the
notification in a queue. A background worker delivers it through the provider for its type, and tries again when a
provider has a problem.

No real provider is involved. `npm start` uses simulated ones: a recipient that contains `invalid` is refused for
good, and one that contains `flaky` fails every other time. Data is kept in memory.

## How delivery works

- `POST /api/notifications` stores the notification as `queued` and returns immediately.
- The worker's `tick()` delivers what is due. In production it runs every 250 ms, **whether or not the previous tick
  has finished**. In tests it is called directly through `app.locals.worker`.
- A provider has one method, `send(notification)`. It returns a promise for `{ messageId }`, or fails with an error. An
  error whose `permanent` property is `true` can't be solved by trying again.

## What already works

- Accepting, reading and listing notifications
- Handing queued notifications to the right provider

## Required changes

1. **Retries.** Failed deliveries must be tried again according to the rules below.
2. **Status.** The status of a notification must reflect what the provider answered.
3. **Duplicates.** A notification is never delivered twice, and `dedupeKey` works as documented.
4. **Manual retry.** Add `POST /api/notifications/:id/retry`.

## Bug reports

**NOTIF-701: "Sent", but never arrived.** During a provider outage every notification was shown as `sent`. The message
id is always missing.

**NOTIF-703: Three identical text messages.** It happens when the provider is slow.

**NOTIF-705: We flooded the provider.** After a failure, the next attempts followed within a second. The provider
blocked us for a while.

**NOTIF-706: More attempts than agreed.** We agreed on five attempts and the provider counted six. We also keep trying
phone numbers that don't exist.

**NOTIF-708: The history shows only the last failure.** Support needs all attempts.

**NOTIF-710: Cancelled message was sent.** We also managed to "cancel" a message that had already arrived.

**NOTIF-711: Broken dashboard.** The dashboard expects a number for every status, and some are missing from
`/api/notifications/stats`.

**NOTIF-713: Bad recipients are accepted.** Phone numbers without a country code only fail later, at the provider.

## API

Errors look like `{ "error": { "code": "INVALID_STATE", "message": "..." } }`. Invalid input answers `400`, and an unknown
notification `404`.

| Method and path | Purpose | Success | Other errors |
|---|---|---|---|
| `POST /api/notifications` | Queue a notification | `202`, or `200` for a known `dedupeKey` | |
| `GET /api/notifications` | List, newest first; optional `status` and `type` | `200` and `{ "data": [notification] }` | |
| `GET /api/notifications/stats` | Number of notifications per status | `200` | |
| `GET /api/notifications/:id` | Get one | `200` | |
| `POST /api/notifications/:id/retry` | Queue a failed one again | `202` and the notification | `409` `INVALID_STATE` |
| `POST /api/notifications/:id/cancel` | Cancel before delivery | `200` and the notification | `409` `INVALID_STATE` |

```json
{ "type": "email", "recipient": "asha@example.com", "subject": "Receipt", "body": "Thank you", "dedupeKey": "order-7-receipt" }
```

```json
{
  "id": "ntf_1", "type": "email", "recipient": "asha@example.com", "subject": "Receipt", "body": "Thank you",
  "dedupeKey": "order-7-receipt", "status": "retrying", "messageId": null,
  "attempts": [{ "at": "2025-06-01T10:00:00.000Z", "outcome": "failed", "error": "Provider timed out" }],
  "createdAt": "2025-06-01T10:00:00.000Z", "nextAttemptAt": "2025-06-01T10:00:01.000Z", "sentAt": null
}
```

An attempt's `outcome` is `delivered` (with `error: null`) or `failed`. Statistics:

```json
{ "queued": 0, "sending": 0, "retrying": 1, "sent": 12, "failed": 0, "cancelled": 0 }
```

## Business rules

**Input**

| Type | Recipient | Body |
|---|---|---|
| `email` | `name@domain.tld`; `subject` is required | up to 10000 characters |
| `sms` | `+`, then 8 to 15 digits, the first not 0 | up to 480 characters |
| `push` | a device token of 8 to 200 characters without spaces | up to 240 characters |

`body` is required. `subject` is ignored, and returned as `null`, for the other types.

**Status**

| Status | Meaning |
|---|---|
| `queued` | Waiting for its first attempt |
| `sending` | A provider is working on it |
| `retrying` | An attempt failed; the next one is at `nextAttemptAt` |
| `sent` | The provider accepted it. `messageId` and `sentAt` are set |
| `failed` | Given up |
| `cancelled` | Cancelled before delivery |

`nextAttemptAt` is `null` for `sent`, `failed` and `cancelled`.

**Delivery and retries**

- `tick()` resolves when all deliveries it started have finished. One failing delivery doesn't affect the others. At
  most 20 notifications are handled per tick, those that have waited longest first.
- A notification gets at most 5 attempts, including the first.
- After failed attempt 1, 2, 3 and 4, the next one follows 1, 2, 4 and 8 seconds later: the delay doubles each time, but
  is never longer than 10 seconds. It counts from the moment the failure is known.
- A permanent error ends the attempts at once.
- `maxAttempts`, `baseDelayMs`, `maxDelayMs` and `batchSize` can be changed through `createApp({ config })`.

**Other rules**

- A request with a known `dedupeKey` creates nothing and returns the existing notification as it is now, whatever its
  status.
- A manual retry is possible only for `failed`. The notification is due immediately and gets 5 new attempts. Its earlier
  attempts stay in the history.
- Only `queued` and `retrying` notifications can be cancelled.

## Sample cases

[SAMPLE_CASES.md](SAMPLE_CASES.md) shows requests with their expected output. `npm run samples` runs them and shows the difference
between the expected and the received output.

## Running the project

Requires Node.js 20 or newer. Run these from this folder.

```bash
npm install
cp .env.example .env     # optional: only needed to change the port
npm start                # http://localhost:3007
```

```bash
npm test                 # everything
npm run samples          # the sample cases
npm run test:unit
npm run test:integration
npm run test:api
npx jest -t "part of a test name"
npm run lint
```

## What to submit

Suggested time: **75–90 minutes**.

- Resolve every bug report and complete every item under "Required changes". Some of the provided
  tests and sample cases fail today; all of them should pass when you are done.
- The tests and sample cases are examples, not the full specification. This document is the specification,
  and your work is assessed against all of it.
- You don't have to write tests. Leave the provided tests and `samples/` as they are.
- Keep what already works working, and keep the documented endpoints, status codes and the exports
  that the existing tests use.
- Leave your finished work in this folder. No build step or packaging is needed.
