# Troubleshooting

## The server will not start

**"Cannot find module" or a syntax error on start.** Run `node --check server.js` and `node --check lib/daraja.js` (and the other files under `lib/`). The repo has no dependencies, so `npm install` should not be needed — if Node itself is missing or older than 20, install Node 20 or newer first.

**Port already in use.** Something else is on port 3000. Either stop it, or start with a different port: `PORT=4000 npm start`.

## Configuration errors

**"Safaricom credentials are not configured on the server."** The server cannot see `CONSUMER_KEY` or `CONSUMER_SECRET`. Check that the file is named `.env` (not `.env.example`), that the values have no quotes or trailing spaces, and that you restarted the server after editing it.

**"Safaricom OAuth rejected the configured credentials."** The key and secret reached Daraja but were refused. Double-check them against the Daraja portal, and make sure the key and secret belong to the same app and environment (sandbox keys do not work in production, and the other way round).

**"The production H.O./Store number is not configured on the server."** `HO_NUMBER` is empty while `MPESA_ENV=production`. Fill it in.

**"The production Till number is not configured on the server."** Same, for `TILL_NUMBER`.

**"The Safaricom passkey is not configured on the server."** `PASSKEY` is empty. Copy the Lipa na M-Pesa Online passkey from the Daraja app — not the consumer secret, they are different values.

**"A public HTTPS CALLBACK_URL is required for production testing."** `CALLBACK_URL` is empty in production. Set it to your public host plus `/api/callback`.

## The prompt never arrives

The status stays pending and the phone shows nothing. Work through this list in order:

1. Check `/api/config`. If it says `sandbox` while you expected production (or the other way round), `MPESA_ENV` is wrong.
2. Check the callback URL is public, HTTPS, and registered exactly in Daraja. A URL that is almost right will not receive callbacks, and a sleeping free Render service can miss them.
3. Check the Till mapping: `HO_NUMBER` is the H.O./Store number and `TILL_NUMBER` is the actual Till. Swapping them, or using the Till for both, can produce an agent/store mismatch error.
4. Check the phone number is a real Safaricom number with M-Pesa active, and that the amount is within the Till's limits.
5. Look at the server log. A masked log line like `STK request accepted for 254712•••78 / KES 100` means Daraja accepted the request; the problem is after that, usually the callback.

## The callback arrives but the page never updates

The page polls `/api/stk-status/:checkoutRequestId` every 3 seconds for up to 2 minutes. If the callback arrives after that window, the page shows a timeout even though the payment went through. Check `GET /api/activity` — if the callback is listed there as successful, the money moved. Reconcile against the M-Pesa message and the business statement.

## 429 Too many requests

`POST /api/stk-push` allows 10 requests per minute per IP. Wait a minute and try again. If you are testing, use the sandbox and space your tests out, or restart the server to clear the in-memory counter.

## The payment shows failed or cancelled

Read the status message on the page — it carries Daraja's own description. Cancelled means the customer cancelled on the phone. Insufficient balance means the customer's M-Pesa balance could not cover the amount. Anything else, check the server log line for the callback description and compare it with the Daraja documentation.

## Still stuck

Report it with: the environment (sandbox or production), the endpoint, the sanitised error message, and the steps to reproduce. Never include credentials, PINs, full phone numbers, access tokens, or unredacted payment payloads.
