# Setup

How to get Nyx-Stk-Push running on your own machine. If you only want to take payments, the README quick start is enough — this page is the longer version with the checks.

## What you need

- Node 20 or newer (`node --version` to check).
- A Daraja app. Sandbox is fine to start; you do not need production keys to run the server.
- No database and no other services.

## Steps

```bash
git clone https://github.com/xhclintohn/Nyx-Stk-Push.git
cd Nyx-Stk-Push
cp .env.example .env
npm start
```

1. Open `.env` and set `MPESA_ENV=sandbox` while you are learning.
2. Fill in `CONSUMER_KEY`, `CONSUMER_SECRET` and `PASSKEY` from your Daraja sandbox app. Leave `HO_NUMBER` and `TILL_NUMBER` empty in sandbox — the server falls back to the test shortcode `174379`.
3. Start the server and open `http://127.0.0.1:3000/`.

## Check it is alive

```bash
curl http://127.0.0.1:3000/health
curl http://127.0.0.1:3000/api/config
curl http://127.0.0.1:3000/api/activity
```

`GET /api/config` should say `sandbox` and `tillConfiguration: true`. If it does not, the server did not pick up your `.env` — check the file name and that you restarted the server after editing it.

## Run the tests

```bash
npm test
```

This runs the zero-dependency `node:test` suite in `test/`. It starts the real server on a spare port, checks every endpoint, and sends a fake successful callback. No real Daraja credentials are used.

## Moving to production

When sandbox works end to end, switch `MPESA_ENV` to `production` and fill in the real `CONSUMER_KEY`, `CONSUMER_SECRET`, `PASSKEY`, `HO_NUMBER`, `TILL_NUMBER` and `CALLBACK_URL`. See [DARAJA.md](DARAJA.md) for the product and Till mapping, and [TROUBLESHOOTING.md](TROUBLESHOOTING.md) if the prompt never arrives.
