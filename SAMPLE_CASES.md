# Sample cases

Each case starts with a freshly started service. Run them all, or one by its number:

```bash
npm run samples
npm run samples -- 3
```

A response can contain more fields than shown here. Names in angle brackets are values from an earlier response.

## 1. A notification is delivered

The worker picks it up shortly after the request.

**Step 1. Input**

```http
POST /api/notifications

{ "type": "email", "recipient": "asha@example.com", "subject": "Receipt", "body": "Thank you" }
```

**Expected output**

```http
202

{ "type": "email", "status": "queued", "attempts": [] }
```

`<id>` is the `id` of this response.

**Step 2. Input**

```http
GET /api/notifications/<id>
```

**Expected output**, within 3 seconds

```http
200

{ "status": "sent", "nextAttemptAt": null, "attempts": [{ "outcome": "delivered", "error": null }] }
```

## 2. A refused recipient

The simulated provider refuses recipients that contain "invalid" for good, so there is only one attempt.

**Step 1. Input**

```http
POST /api/notifications

{ "type": "email", "recipient": "invalid@example.com", "subject": "Receipt", "body": "Thank you" }
```

**Expected output**

```http
202
```

`<id>` is the `id` of this response.

**Step 2. Input**

```http
GET /api/notifications/<id>
```

**Expected output**, within 3 seconds

```http
200

{ "status": "failed", "messageId": null, "attempts": [{ "outcome": "failed" }] }
```

## 3. The same dedupeKey twice

The second request creates nothing.

**Step 1. Input**

```http
POST /api/notifications

{
  "type": "email",
  "recipient": "asha@example.com",
  "subject": "Receipt",
  "body": "Thank you",
  "dedupeKey": "order-7"
}
```

**Expected output**

```http
202
```

`<id>` is the `id` of this response.

**Step 2. Input**

```http
POST /api/notifications

{
  "type": "email",
  "recipient": "asha@example.com",
  "subject": "Receipt",
  "body": "Thank you",
  "dedupeKey": "order-7"
}
```

**Expected output**

```http
200

{ "id": "{{id } }" }
```

## 4. A phone number without a country code

It must start with + and the country code.

**Step 1. Input**

```http
POST /api/notifications

{ "type": "sms", "recipient": "9876543210", "body": "Hello" }
```

**Expected output**

```http
400
```

## 5. Statistics always show every status

Nothing has been queued yet.

**Step 1. Input**

```http
GET /api/notifications/stats
```

**Expected output**

```http
200

{ "queued": 0, "sending": 0, "retrying": 0, "sent": 0, "failed": 0, "cancelled": 0 }
```

## 6. Retrying by hand

Only a failed notification can be queued again.

**Step 1. Input**

```http
POST /api/notifications

{ "type": "email", "recipient": "invalid@example.com", "subject": "Receipt", "body": "Thank you" }
```

**Expected output**

```http
202
```

`<id>` is the `id` of this response.

**Step 2. Input**

```http
GET /api/notifications/<id>
```

**Expected output**, within 3 seconds

```http
200

{ "status": "failed" }
```

**Step 3. Input**

```http
POST /api/notifications/<id>/retry
```

**Expected output**

```http
202

{ "id": "{{id } }" }
```
