const config = require('./config');

const FETCH_TIMEOUT_MS = 15000;

function currentTimestamp() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`;
}

function buildPassword(businessShortCode, passkey, timestamp) {
  return Buffer.from(`${businessShortCode}${passkey}${timestamp}`).toString('base64');
}

async function fetchJson(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const data = await response.json().catch(() => ({}));
    return { response, data };
  } finally {
    clearTimeout(timer);
  }
}

async function getAccessToken() {
  const key = process.env.CONSUMER_KEY;
  const secret = process.env.CONSUMER_SECRET;
  if (!key || !secret) throw new Error('Safaricom credentials are not configured on the server.');
  const credentials = Buffer.from(`${key}:${secret}`).toString('base64');
  let result;
  try {
    result = await fetchJson(`${config.safaricomBaseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
      headers: { Authorization: `Basic ${credentials}`, Accept: 'application/json' }
    });
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Safaricom did not answer the token request in time.');
    throw error;
  }
  if (!result.response.ok || !result.data.access_token) {
    throw new Error('Safaricom OAuth rejected the configured credentials.');
  }
  return result.data.access_token;
}

async function sendStkPush(req, phoneNumber, amount) {
  const businessShortCode = config.businessShortCode();
  const tillNumber = config.tillNumber();
  if (!businessShortCode) throw new Error('The production H.O./Store number is not configured on the server.');
  if (!tillNumber) throw new Error('The production Till number is not configured on the server.');
  const transactionType = config.transactionType();
  const passkey = process.env.PASSKEY;
  if (!passkey) throw new Error('The Safaricom passkey is not configured on the server.');
  const timestamp = currentTimestamp();
  const password = buildPassword(businessShortCode, passkey, timestamp);
  const token = await getAccessToken();
  let result;
  try {
    result = await fetchJson(`${config.safaricomBaseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        BusinessShortCode: businessShortCode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: transactionType,
        Amount: amount,
        PartyA: phoneNumber,
        PartyB: tillNumber,
        PhoneNumber: phoneNumber,
        AccountReference: 'Till payment',
        TransactionDesc: 'Buy Goods payment',
        CallBackURL: config.getCallbackUrl(req)
      })
    });
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Safaricom did not answer the STK request in time.');
    throw error;
  }
  const data = result.data;
  if (!result.response.ok || data.ResponseCode !== '0') {
    const message = data.errorMessage || data.ResponseDescription || 'Safaricom could not accept the STK request.';
    throw new Error(message);
  }
  return data;
}

module.exports = { FETCH_TIMEOUT_MS, currentTimestamp, buildPassword, getAccessToken, sendStkPush };
