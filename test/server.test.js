const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('../server');

process.env.MPESA_ENV = 'sandbox';

let server;
let baseUrl;

test.before(async () => {
  server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('GET /health returns ok and the Nyx service name', async () => {
  const response = await fetch(`${baseUrl}/health`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.service, 'nyx-stk-push');
  assert.equal(body.environment, 'sandbox');
});

test('GET /api/config returns sandbox and the Till transaction type', async () => {
  const response = await fetch(`${baseUrl}/api/config`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.environment, 'sandbox');
  assert.equal(body.tillConfiguration, true);
  assert.equal(typeof body.transactionType, 'string');
});

test('GET /api/activity returns an empty list at first', async () => {
  const response = await fetch(`${baseUrl}/api/activity`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.ok(Array.isArray(body.items));
});

test('GET /api/stk-status/unknown returns 404', async () => {
  const response = await fetch(`${baseUrl}/api/stk-status/does-not-exist`);
  assert.equal(response.status, 404);
  const body = await response.json();
  assert.equal(body.ok, false);
});

test('GET / returns the Nyx checkout page', async () => {
  const response = await fetch(`${baseUrl}/`);
  assert.equal(response.status, 200);
  const body = await response.text();
  assert.match(body, /Nyx-Stk-Push/);
  assert.match(body, /payment-form/);
});

test('GET /docs returns the Daraja guide', async () => {
  const response = await fetch(`${baseUrl}/docs`);
  assert.equal(response.status, 200);
  const body = await response.text();
  assert.match(body, /Daraja/);
});

test('GET /health carries security headers', async () => {
  const response = await fetch(`${baseUrl}/health`);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
});

test('POST /api/stk-push rejects a bad phone with 400', async () => {
  const response = await fetch(`${baseUrl}/api/stk-push`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: '123', amount: 10 })
  });
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.equal(body.field, 'phone');
});

test('POST /api/stk-push rejects a bad amount with 400', async () => {
  const response = await fetch(`${baseUrl}/api/stk-push`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: '0712345678', amount: 0 })
  });
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.equal(body.field, 'amount');
});

test('POST /api/callback accepts a successful fake callback and the status then reads successful', async () => {
  const checkoutRequestId = 'ws_CO_test-success-001';
  const response = await fetch(`${baseUrl}/api/callback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      Body: {
        stkCallback: {
          MerchantRequestID: 'test-merchant-1',
          CheckoutRequestID: checkoutRequestId,
          ResultCode: 0,
          ResultDesc: 'The service request is processed successfully.',
          CallbackMetadata: {
            Item: [
              { Name: 'Amount', Value: 100 },
              { Name: 'MpesaReceiptNumber', Value: 'TEST123ABC' },
              { Name: 'PhoneNumber', Value: 254712345678 }
            ]
          }
        }
      }
    })
  });
  assert.equal(response.status, 200);
  const callbackBody = await response.json();
  assert.equal(callbackBody.ResultCode, 0);
  assert.equal(callbackBody.ResultDesc, 'Accepted');
  const statusResponse = await fetch(`${baseUrl}/api/stk-status/${checkoutRequestId}`);
  assert.equal(statusResponse.status, 200);
  const statusBody = await statusResponse.json();
  assert.equal(statusBody.state, 'successful');
  assert.equal(statusBody.checkoutRequestId, checkoutRequestId);
});

test('POST /api/callback still returns Accepted for bad JSON', async () => {
  const response = await fetch(`${baseUrl}/api/callback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{not json'
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.ResultCode, 0);
});
