# Changelog

## v1.0.0 — 2026-12-09

First release of Nyx-Stk-Push, a fork of the XCASPER SPACE STK Till Push, led by xhclinton.

- Nyx rebrand: Nyx-Stk-Push name, Nyx Hosting identity, WhatsApp channel link in the footer and on the checkout page, and the Manus invitation removed from the page.
- Server refactored from one file into `lib/`: `config`, `phone`, `amount`, `callback`, `daraja`, `activity` and `http`. The server entry point is now thin. All original endpoints and behaviour are kept.
- Rate limiting on `POST /api/stk-push`: 10 requests per minute per IP, answered with 429.
- Security headers on every response (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, content security policy).
- 15-second timeouts on Daraja token and STK requests, so a hung upstream cannot hang the server.
- Transaction statuses now prune after 30 minutes; the activity log still caps at 30 events.
- Phone numbers are masked in logs and in the activity feed.
- Graceful shutdown on SIGTERM and SIGINT.
- Checkout page: amount quick chips (KES 10 / 50 / 100 / 500), live phone formatting and validation, copy-checkout-ID button, double-submit guard.
- Animations: page fade and slide-in, staggered hero steps, button hover lift, loading spinner state, pending status pulse, success pop, ambient float, focus-visible rings, and `prefers-reduced-motion` support. Layout stays responsive down to 360px.
- Docs reworked in plain language: a new README with a table of contents, API reference, status table and troubleshooting summary, plus `docs/SETUP.md`, `docs/DARAJA.md`, `docs/API.md` and `docs/TROUBLESHOOTING.md`.
- Tests added: zero-dependency `node:test` suite covering phone normalising, amount validation, callback classification, and the live server (health, config, activity, status 404, checkout page, docs page, bad phone/amount, fake successful callback, bad-JSON callback). Run with `npm test`.
- Original credits kept in full in the README, ACKNOWLEDGEMENTS.md and LICENSE; xhclinton added as lead maintainer of the fork.
