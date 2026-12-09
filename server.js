const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');
const config = require('./lib/config');
const { normalizePhone, maskPhone } = require('./lib/phone');
const { validateAmount } = require('./lib/amount');
const { classifyCallback } = require('./lib/callback');
const { setStatus, getStatus, addActivity, getActivity } = require('./lib/activity');
const { sendJson, sendText, readRequestBody } = require('./lib/http');
const { sendStkPush } = require('./lib/daraja');

const PUBLIC_DIR = path.join(__dirname, 'public');
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 10;
const rateLimits = new Map();

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function clientIp(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || req.socket.remoteAddress || 'unknown';
}

function rateLimited(req) {
  const ip = clientIp(req);
  const now = Date.now();
  const entry = rateLimits.get(ip);
  if (!entry || now - entry.startedAt >= RATE_LIMIT_WINDOW_MS) {
    rateLimits.set(ip, { count: 1, startedAt: now });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT_MAX;
}

function serveStatic(req, res, pathname) {
  const requested = pathname === '/' ? '/index.html' : (pathname === '/docs' || pathname === '/docs/' ? '/docs.html' : pathname);
  const filePath = path.resolve(PUBLIC_DIR, `.${requested}`);
  if (!filePath.startsWith(`${PUBLIC_DIR}${path.sep}`)) {
    sendText(res, 403, 'Forbidden', 'text/plain; charset=utf-8');
    return;
  }
  fs.readFile(filePath, (error, content) => {
    if (error) {
      sendText(res, 404, 'Not found', 'text/plain; charset=utf-8');
      return;
    }
    const extension = path.extname(filePath).toLowerCase();
    sendText(res, 200, content, contentTypes[extension] || 'application/octet-stream');
  });
}

async function handleStkRequest(req, res) {
  let input;
  try {
    input = JSON.parse(await readRequestBody(req) || '{}');
  } catch {
    sendJson(res, 400, { ok: false, message: 'Please send a valid JSON request.' });
    return;
  }
  const phoneNumber = normalizePhone(input.phone);
  const amount = validateAmount(input.amount);
  if (!phoneNumber) {
    sendJson(res, 400, { ok: false, field: 'phone', message: 'Enter a valid Kenyan number, for example 0712 345 678.' });
    return;
  }
  if (!amount) {
    sendJson(res, 400, { ok: false, field: 'amount', message: 'Enter a whole-number amount between KES 1 and KES 150,000.' });
    return;
  }
  if (rateLimited(req)) {
    sendJson(res, 429, { ok: false, message: 'Too many STK requests. Wait a minute and try again.' });
    return;
  }
  try {
    const result = await sendStkPush(req, phoneNumber, amount);
    setStatus(result.CheckoutRequestID, {
      state: 'pending',
      title: 'Prompt sent to your phone',
      message: 'Approve the M-Pesa prompt on your phone to complete the Till payment.'
    });
    addActivity({
      type: 'request',
      state: 'pending',
      title: 'STK prompt accepted',
      message: `KES ${amount} request accepted for ${maskPhone(phoneNumber)}`,
      checkoutRequestId: result.CheckoutRequestID
    });
    console.log(`STK request accepted for ${maskPhone(phoneNumber)} / KES ${amount}`);
    sendJson(res, 200, {
      ok: true,
      message: 'STK prompt sent. Approve it on your phone to complete the payment.',
      checkoutRequestId: result.CheckoutRequestID,
      customerMessage: result.CustomerMessage
    });
  } catch (error) {
    console.error('STK request failed:', error.message);
    sendJson(res, 502, { ok: false, message: error.message || 'The payment request could not be started.' });
  }
}

function handleCallback(req, res) {
  readRequestBody(req)
    .then((body) => {
      let payload = {};
      try { payload = JSON.parse(body || '{}'); } catch { payload = {}; }
      const callback = payload?.Body?.stkCallback;
      if (callback?.CheckoutRequestID) {
        const classified = classifyCallback(callback);
        setStatus(callback.CheckoutRequestID, classified);
        addActivity({
          type: 'callback',
          state: classified.state,
          title: classified.title,
          message: classified.message,
          checkoutRequestId: callback.CheckoutRequestID
        });
      }
      if (Number(callback?.ResultCode) === 0) {
        const items = callback.CallbackMetadata?.Item || [];
        const details = Object.fromEntries(items.map((item) => [item.Name, item.Value]));
        console.log(`Payment successful: KES ${details.Amount || '?'} / receipt ${details.MpesaReceiptNumber || '?'}`);
      } else if (callback) {
        console.log(`Payment failed or cancelled: ${callback.ResultDesc || 'Unknown result'}`);
      } else {
        console.log('Received an unrecognized Safaricom callback.');
      }
      sendJson(res, 200, { ResultCode: 0, ResultDesc: 'Accepted' });
    })
    .catch(() => sendJson(res, 400, { ResultCode: 0, ResultDesc: 'Accepted' }));
}

function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (req.method === 'GET' && url.pathname === '/api/config') {
      sendJson(res, 200, {
        environment: config.isProduction ? 'production' : 'sandbox',
        transactionType: config.transactionType(),
        tillConfiguration: config.tillConfigured()
      });
      return;
    }
    if (req.method === 'GET' && url.pathname === '/health') {
      sendJson(res, 200, { ok: true, service: 'nyx-stk-push', environment: config.isProduction ? 'production' : 'sandbox' });
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/activity') {
      sendJson(res, 200, { ok: true, items: getActivity() });
      return;
    }
    if (req.method === 'GET' && url.pathname.startsWith('/api/stk-status/')) {
      const checkoutRequestId = decodeURIComponent(url.pathname.slice('/api/stk-status/'.length));
      const status = getStatus(checkoutRequestId);
      if (!status) {
        sendJson(res, 404, { ok: false, message: 'Transaction status not found.' });
        return;
      }
      sendJson(res, 200, { ok: true, ...status });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/stk-push') {
      await handleStkRequest(req, res);
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/callback') {
      handleCallback(req, res);
      return;
    }
    if (req.method === 'GET') {
      serveStatic(req, res, url.pathname);
      return;
    }
    sendJson(res, 405, { ok: false, message: 'Method not allowed.' });
  });
}

function start(port) {
  const server = createServer();
  const listenPort = port || config.PORT;
  server.listen(listenPort, '0.0.0.0', () => {
    console.log(`Nyx-Stk-Push listening on port ${listenPort}`);
  });
  const shutdown = () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
  return server;
}

if (require.main === module) start();

module.exports = { createServer, start };
