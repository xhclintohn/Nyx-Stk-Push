# API reference

The server is plain Node with no framework. All JSON responses use `Content-Type: application/json` and carry security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and a content security policy). Request bodies are capped at 32 KB.

## Pages

### `GET /`

The checkout page. Returns HTML.

### `GET /docs`

The in-app Daraja setup guide. Returns HTML.

## `GET /health`

Check the server is up.

```bash
curl http://127.0.0.1:3000/health
```

Response:

```json
{
  "ok": true,
  "service": "nyx-stk-push",
  "environment": "sandbox"
}
```

## `GET /api/config`

What the server is running with. No secrets are returned.

```bash
curl http://127.0.0.1:3000/api/config
```

Response:

```json
{
  "environment": "sandbox",
  "transactionType": "CustomerPayBillOnline",
  "tillConfiguration": true
}
```

In production, `transactionType` is `CustomerBuyGoodsOnline` and `tillConfiguration` is only `true` when both `HO_NUMBER` and `TILL_NUMBER` are set.

## `GET /api/activity`

The recent in-memory activity list, newest first, up to 30 events. Phone numbers are masked.

```bash
curl http://127.0.0.1:3000/api/activity
```

Response:

```json
{
  "ok": true,
  "items": [
    {
      "type": "request",
      "state": "pending",
      "title": "STK prompt accepted",
      "message": "KES 100 request accepted for 254712•••78",
      "checkoutRequestId": "ws_CO_1234567890abcdef",
      "createdAt": 1765315200000
    }
  ]
}
```

## `GET /api/stk-status/:checkoutRequestId`

The stored status for one payment.

```bash
curl http://127.0.0.1:3000/api/stk-status/ws_CO_1234567890abcdef
```

Response when found:

```json
{
  "ok": true,
  "state": "successful",
  "title": "Payment successful",
  "message": "The Till payment was completed successfully.",
  "checkoutRequestId": "ws_CO_1234567890abcdef",
  "createdAt": 1765315200000
}
```

Response when not found (404):

```json
{
  "ok": false,
  "message": "Transaction status not found."
}
```

Possible `state` values: `pending`, `successful`, `cancelled`, `insufficient`, `timeout`, `failed`. See the status table in the README.

## `POST /api/stk-push`

Send an STK prompt to a customer's phone. Limited to 10 requests per minute per IP — past that, it answers 429.

Request:

```bash
curl -X POST http://127.0.0.1:3000/api/stk-push \
  -H 'Content-Type: application/json' \
  -d '{"phone": "0712345678", "amount": 100}'
```

- `phone` — a Kenyan Safaricom number: `07…`, `01…`, `+254…` or `254…`.
- `amount` — a whole number from 1 to 150,000.

Success response (200):

```json
{
  "ok": true,
  "message": "STK prompt sent. Approve it on your phone to complete the payment.",
  "checkoutRequestId": "ws_CO_1234567890abcdef",
  "customerMessage": "Success. Request accepted for processing"
}
```

Bad phone (400):

```json
{
  "ok": false,
  "field": "phone",
  "message": "Enter a valid Kenyan number, for example 0712 345 678."
}
```

Bad amount (400):

```json
{
  "ok": false,
  "field": "amount",
  "message": "Enter a whole-number amount between KES 1 and KES 150,000."
}
```

Daraja failure (502):

```json
{
  "ok": false,
  "message": "Safaricom OAuth rejected the configured credentials."
}
```

A 200 here only means Daraja accepted the request. Poll `/api/stk-status/:checkoutRequestId` for the real result.

## `POST /api/callback`

Safaricom's callback endpoint. You do not call this yourself — Daraja does, after the customer acts on the prompt.

It always answers 200 with:

```json
{
  "ResultCode": 0,
  "ResultDesc": "Accepted"
}
```

Even when the callback body is not valid JSON. The server stores the classified result under the callback's `CheckoutRequestID`, so the checkout page can show it. A `ResultCode` of `0` means successful; `1032` (or cancel wording) means cancelled; insufficient-balance wording means insufficient; `1037` (or timeout wording) means timeout; anything else means failed.
