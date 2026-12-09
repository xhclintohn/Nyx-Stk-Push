# Nyx-Stk-Push

A small, plain M-Pesa STK Push checkout for a Safaricom **Buy Goods Till**, using Daraja. A customer types their Safaricom number and an amount, their phone gets an M-Pesa prompt, and they approve it with their PIN. That is the whole flow.

No accounts, no database, no extra services. The server is plain Node with no dependencies, and it keeps every secret on the server — the browser never sees a consumer key, a passkey, or a token.

> This uses **M-Pesa Express / Lipa na M-Pesa Online** for the customer-facing STK prompt. It is not the separate Business Buy Goods B2B API.

## Contents

- [How it works](#how-it-works)
- [Quick start](#quick-start)
- [Daraja setup](#daraja-setup)
- [Configuration](#configuration)
- [API reference](#api-reference)
- [What each payment status means](#what-each-payment-status-means)
- [Deployment](#deployment)
- [Project structure](#project-structure)
- [Security](#security)
- [Troubleshooting](#troubleshooting)
- [Contributors](#contributors)
- [License](#license)

## How it works

Three steps, in order:

1. **The customer enters a number and an amount.** The page accepts `07…`, `01…`, `+254…` or `254…` and normalises it to `2547XXXXXXXX`. The amount must be a whole number from KES 1 to KES 150,000.
2. **The server asks Daraja for an STK prompt.** It gets an OAuth token, builds the STK password from the shortcode, passkey and timestamp, and posts to Daraja. Daraja sends the prompt to the customer's phone.
3. **Safaricom calls back with the result.** The server stores the result and the page polls for it. The result is only ever decided by the callback — never by the first STK response, which only means Daraja accepted the request.

The important mapping for a Till:

| Your value | Daraja field | What it is |
|---|---|---|
| `HO_NUMBER` | `BusinessShortCode` | H.O. or Store number |
| `TILL_NUMBER` | `PartyB` | The actual Buy Goods Till customers see |
| Fixed in production | `TransactionType` | `CustomerBuyGoodsOnline` |
| Customer input | `PartyA` and `PhoneNumber` | Normalised `2547XXXXXXXX` / `2541XXXXXXXX` |
| Protected runtime value | `CallBackURL` | Your public HTTPS callback URL |

The H.O./Store number and the Till number must belong to the same merchant. Using the Till number for both fields can produce an agent/store mismatch error in the callback.

## Quick start

You need Node 20 or newer. Nothing else to install — there are no dependencies.

```bash
git clone https://github.com/xhclintohn/Nyx-Stk-Push.git
cd Nyx-Stk-Push
cp .env.example .env
```

Open `.env` and fill in your Daraja values. Start in sandbox first, so nothing real can be charged while you learn the flow.

```bash
npm start
```

Then open the checkout at `http://127.0.0.1:3000/` and the Daraja guide at `http://127.0.0.1:3000/docs`.

Useful checks while it is running:

```bash
curl http://127.0.0.1:3000/health
curl http://127.0.0.1:3000/api/config
curl http://127.0.0.1:3000/api/activity
```

Run the tests any time with:

```bash
npm test
```

## Daraja setup

Full detail lives in [docs/DARAJA.md](docs/DARAJA.md) and the in-app guide at `/docs`. The short version:

1. In the [Daraja portal](https://developer.safaricom.co.ke/), create or open your app and add the **M-Pesa Express / Lipa na M-Pesa Online** product. The separate Business Buy Goods product does not replace it.
2. Copy the production consumer key, consumer secret and Lipa na M-Pesa passkey into your environment. Never put them in the frontend or commit them.
3. Confirm your H.O./Store number (`HO_NUMBER`) and your customer-facing Till number (`TILL_NUMBER`) from the M-Pesa Business Till structure.
4. Deploy the app somewhere public with HTTPS, then set `CALLBACK_URL` to that host plus `/api/callback` and register that exact URL in Daraja.
5. Test with a real Safaricom number and a small amount you approve. Check the result against the M-Pesa message and the business statement — an HTTP 200 only means the request was accepted.

## Configuration

| Variable | Required | What it does |
|---|---|---|
| `MPESA_ENV` | Yes | `sandbox` or `production`. Sandbox uses `sandbox.safaricom.co.ke` and the test shortcode. |
| `CONSUMER_KEY` | Yes | Daraja app consumer key. |
| `CONSUMER_SECRET` | Yes | Daraja app consumer secret. |
| `PASSKEY` | Yes | Lipa na M-Pesa Online passkey for the app. |
| `HO_NUMBER` | Production | H.O./Store number, used as `BusinessShortCode`. |
| `TILL_NUMBER` | Production | Buy Goods Till number, used as `PartyB`. |
| `CALLBACK_URL` | Production | Public HTTPS URL ending in `/api/callback`. |
| `MPESA_TRANSACTION_TYPE` | No | Defaults to `CustomerBuyGoodsOnline` in production, `CustomerPayBillOnline` in sandbox. |
| `SHORTCODE` | Sandbox only | Test shortcode, defaults to `174379`. |
| `PORT` | No | Defaults to `3000` locally; Render injects its own. |

In production the server refuses an STK request when `HO_NUMBER` or `TILL_NUMBER` is missing.

## API reference

See [docs/API.md](docs/API.md) for the full reference with example requests and responses. Summary:

| Method and path | What it does |
|---|---|
| `GET /` | The checkout page. |
| `GET /docs` | The in-app Daraja setup guide. |
| `GET /health` | `{"ok": true, "service": "nyx-stk-push", "environment": "sandbox"}`. |
| `GET /api/config` | Environment, transaction type, and whether the Till is configured. |
| `GET /api/activity` | The recent in-memory activity list (phones masked). |
| `GET /api/stk-status/:checkoutRequestId` | The stored status for one payment, or 404. |
| `POST /api/stk-push` | Send an STK prompt. Body: `{"phone": "0712345678", "amount": 100}`. |
| `POST /api/callback` | Safaricom's callback. Always answers `{"ResultCode": 0, "ResultDesc": "Accepted"}`. |

`POST /api/stk-push` is rate-limited to 10 requests per minute per IP and answers 429 when that is passed. Request bodies are capped at 32 KB.

Example STK request:

```bash
curl -X POST http://127.0.0.1:3000/api/stk-push \
  -H 'Content-Type: application/json' \
  -d '{"phone": "0712345678", "amount": 100}'
```

Example success response:

```json
{
  "ok": true,
  "message": "STK prompt sent. Approve it on your phone to complete the payment.",
  "checkoutRequestId": "ws_CO_1234567890abcdef",
  "customerMessage": "Success. Request accepted for processing"
}
```

## What each payment status means

| Status | Meaning |
|---|---|
| Pending | Daraja accepted the prompt. The customer should check their phone. |
| Successful | Callback `ResultCode` is `0`. The money moved. |
| Cancelled | The customer cancelled the prompt, including code `1032`. |
| Insufficient balance | The callback text mentions insufficient balance. |
| Timeout | The prompt expired, or no response arrived from the phone. |
| Failed | Safaricom returned another non-success result. |

The page polls `/api/stk-status/:id` every 3 seconds, up to 40 times. If no callback arrives in that window it shows a timeout and tells you to check the M-Pesa message or statement.

The activity log is in memory only and keeps the last 30 events. Transaction statuses are kept for 30 minutes, then dropped. If you need lasting records, add a database or a reconciliation job — do not rely on this log as your books.

## Deployment

### Render

`render.yaml` in this repo defines a Render Web Service. Create the service from this repo, pick the Blueprint, then add every value from `.env.example` in Render's Environment settings. After the first deploy, copy the service's HTTPS URL into `CALLBACK_URL` with `/api/callback` on the end, redeploy, and register that exact callback URL in Daraja.

Render Free services sleep after inactivity, so use a paid instance for live payment traffic — a sleeping service can miss a callback.

### VPS or any Node host

```bash
git clone https://github.com/xhclintohn/Nyx-Stk-Push.git
cd Nyx-Stk-Push
cp .env.example .env
npm start
```

Run it behind a process manager (for example `pm2 start server.js --name nyx-stk-push`) and behind HTTPS with a public callback URL. The server listens on `0.0.0.0` and uses `PORT` when it is set.

## Project structure

```text
.
├── server.js                 # Thin entry: routes, rate limiting, shutdown
├── lib/
│   ├── config.js             # Environment, Daraja URLs, Till mapping
│   ├── phone.js              # Kenyan phone normalising and masking
│   ├── amount.js             # Amount validation (1..150000)
│   ├── callback.js           # Callback result classification
│   ├── daraja.js             # OAuth token, STK password, STK request
│   ├── activity.js           # In-memory status and activity stores
│   └── http.js               # JSON/text replies, security headers, body limit
├── public/
│   ├── index.html            # Checkout page
│   ├── docs.html             # In-app Daraja guide
│   ├── app.js                # Validation, request flow, polling, activity
│   ├── styles.css            # Dark navy/green responsive styling and animation
│   ├── manus-routes.json     # Managed route manifest
│   └── assets/
│       ├── mpesa-logo.png
│       └── proof/             # Supplied Daraja dashboard screenshot (redacted)
├── test/                     # Zero-dependency node:test suite
├── docs/                     # Setup, Daraja, API and troubleshooting guides
├── .env.example              # Safe configuration template
├── render.yaml               # Render Web Service Blueprint
├── app.config.ts             # Managed project logo metadata
├── CHANGELOG.md
└── README.md
```

## Security

- Keep `CONSUMER_KEY`, `CONSUMER_SECRET` and `PASSKEY` in protected runtime configuration only. Never commit `.env`, never paste credentials into the frontend, and never log them.
- Production callbacks must be public HTTPS. Do not use a public request tester as a callback URL.
- Phone numbers are masked in logs and in the activity feed (`254712•••78`). Full numbers are never stored on disk by this app.
- A payment is only successful when the callback says so. Reconcile successful payments against the merchant statement.
- Do not send duplicate live STK requests while debugging. Use `/health` and `/api/config` for non-payment checks.
- See [CONTRIBUTING.md](CONTRIBUTING.md) for the full security rules for contributors.

## Troubleshooting

Common problems and fixes are in [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md). The three that come up most:

- **"Safaricom credentials are not configured"** — `.env` is missing or `CONSUMER_KEY` / `CONSUMER_SECRET` is empty. Check the file is named `.env`, not `.env.example`.
- **"The production H.O./Store number is not configured"** — `HO_NUMBER` or `TILL_NUMBER` is missing in production mode.
- **The prompt never arrives, and the status stays pending** — the callback URL is wrong, not public, not HTTPS, or not registered in Daraja. Fix the URL first, then test again.

## Contributors

- **xhclinton** ([xhclintohn](https://github.com/xhclintohn)) — lead maintainer of the Nyx-Stk-Push fork. WhatsApp channel: <https://whatsapp.com/channel/0029Vb7dL1LHltY3pgCvwR3B>
- **Casper-Tech-ke** ([Casper-Tech-ke](https://github.com/Casper-Tech-ke/)) — built the original STK Till Push this fork is based on, and project owner of the original.
- **Fortunatusmokaya** ([Fortunatusmokaya](https://github.com/Fortunatusmokaya)) — original STK Push base and starting implementation.
- **mauricegift** ([mauricegift](https://github.com/mauricegift)) — knowledge, ideas, and technical direction.
- **kkeizza** ([kkeizza](https://github.com/kkeizza/)) — watch-over, review, and support.
- **SPACE TECH KE DEVS** — ongoing improvements, production deployment, documentation, and maintenance of the original.
- **Manus** — initial project scaffold.

See the full [acknowledgements](ACKNOWLEDGEMENTS.md).

## License

MIT. See [LICENSE](LICENSE). Copyright (c) 2026 Casper-Tech-ke and SPACE TECH KE DEVS, with the Nyx-Stk-Push fork led by xhclinton.
