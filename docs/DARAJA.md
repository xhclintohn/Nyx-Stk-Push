# Daraja

How this app talks to Safaricom Daraja, and what to set up in the Daraja portal.

## The right product

Use **M-Pesa Express / Lipa na M-Pesa Online**. That is the product that sends a customer-facing STK prompt to a phone. The separate **Business Buy Goods** product is for business-to-business payments and does not replace STK Push.

In your Daraja app, add M-Pesa Express / Lipa na M-Pesa Online and use its production passkey. Sandbox uses the same paths under `sandbox.safaricom.co.ke`.

## The Till mapping

| Your value | Daraja field | What it is |
|---|---|---|
| `HO_NUMBER` | `BusinessShortCode` | H.O. or Store number |
| `TILL_NUMBER` | `PartyB` | The actual Buy Goods Till customers see |
| Fixed in production | `TransactionType` | `CustomerBuyGoodsOnline` |
| Customer input | `PartyA` and `PhoneNumber` | Normalised `2547XXXXXXXX` / `2541XXXXXXXX` |
| Protected runtime value | `CallBackURL` | Your public HTTPS callback URL |

The H.O./Store number and the Till number must belong to the same merchant structure. Using the Till number for both fields can produce an agent/store mismatch callback error.

## The three calls

### 1. Get an OAuth token

```http
POST https://api.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials
Authorization: Basic base64(CONSUMER_KEY:CONSUMER_SECRET)
Accept: application/json
```

The server does this in `lib/daraja.js` (`getAccessToken`) with a 15-second timeout. If Daraja rejects the credentials, the STK request fails with a 502 and the message "Safaricom OAuth rejected the configured credentials."

### 2. Send the STK Push

```http
POST https://api.safaricom.co.ke/mpesa/stkpush/v1/processrequest
Authorization: Bearer ACCESS_TOKEN
Content-Type: application/json
Accept: application/json
```

The server builds `Password` as base64 of `BusinessShortCode + Passkey + Timestamp`, where the timestamp is `YYYYMMDDHHmmss` in UTC. The request body looks like this:

```json
{
  "BusinessShortCode": "HO_OR_STORE_NUMBER",
  "Password": "SERVER_GENERATED_BASE64_PASSWORD",
  "Timestamp": "YYYYMMDDHHmmss",
  "TransactionType": "CustomerBuyGoodsOnline",
  "Amount": 10,
  "PartyA": "2547XXXXXXXX",
  "PartyB": "TILL_NUMBER",
  "PhoneNumber": "2547XXXXXXXX",
  "AccountReference": "Till payment",
  "TransactionDesc": "Buy Goods payment",
  "CallBackURL": "https://your-domain.example/api/callback"
}
```

A success response from Daraja only means the request was accepted. It does not mean the money moved.

### 3. Receive the callback

Safaricom posts the result to your `CallBackURL`. The server answers immediately with:

```json
{
  "ResultCode": 0,
  "ResultDesc": "Accepted"
}
```

It then classifies the result and stores it under the `CheckoutRequestID`, so the page can poll `GET /api/stk-status/:checkoutRequestId`. See [API.md](API.md) for the status values.

## Callback checklist

- The callback URL must be public and reachable from the internet.
- It must be HTTPS in production. HTTP is only allowed for sandbox simulation.
- Register the exact URL in Daraja before testing. A URL that is almost right will not receive callbacks.
- Do not use a public request tester as the callback URL.
- The server answers `ResultCode 0` even for a callback it cannot parse, so Safaricom does not keep retrying a bad payload.

## Official references

- [Safaricom Daraja FAQs](https://developer.safaricom.co.ke/faqs)
- [Daraja Getting Started](https://developer.safaricom.co.ke/apis/GettingStarted)
- [Safaricom M-Pesa Express documentation](https://developer.safaricom.co.ke/apis/MpesaExpressSimulate)
- [Safaricom Lipa na M-Pesa sample discussion on Till identifiers](https://github.com/safaricom/LNMOnlineAndroidSample/issues/8)
- [Safaricom Business Till guide](https://www.safaricom.co.ke/images/Downloads/the-mpesa-business-till-guide.pdf)
