const isProduction = process.env.MPESA_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;
const safaricomBaseUrl = isProduction ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';

function transactionType() {
  return process.env.MPESA_TRANSACTION_TYPE || (isProduction ? 'CustomerBuyGoodsOnline' : 'CustomerPayBillOnline');
}

function businessShortCode() {
  return process.env.HO_NUMBER || (isProduction ? '' : (process.env.SHORTCODE || '174379'));
}

function tillNumber() {
  return process.env.TILL_NUMBER || (isProduction ? '' : (process.env.SHORTCODE || '174379'));
}

function getCallbackUrl(req) {
  if (process.env.CALLBACK_URL) return process.env.CALLBACK_URL;
  if (isProduction) throw new Error('A public HTTPS CALLBACK_URL is required for production testing.');
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const forwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
  const protocol = forwardedProto || 'http';
  const host = forwardedHost || req.headers.host;
  return `${protocol}://${host}/api/callback`;
}

function tillConfigured() {
  return isProduction ? Boolean(process.env.HO_NUMBER && process.env.TILL_NUMBER) : true;
}

module.exports = { isProduction, PORT, safaricomBaseUrl, transactionType, businessShortCode, tillNumber, getCallbackUrl, tillConfigured };
