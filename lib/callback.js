function classifyCallback(callback) {
  const code = Number(callback?.ResultCode);
  const description = String(callback?.ResultDesc || '').toLowerCase();
  if (code === 0) return { state: 'successful', title: 'Payment successful', message: 'The Till payment was completed successfully.' };
  if (description.includes('insufficient') || description.includes('balance')) return { state: 'insufficient', title: 'Insufficient balance', message: callback.ResultDesc || 'The customer did not have enough M-Pesa balance.' };
  if (code === 1032 || description.includes('cancel')) return { state: 'cancelled', title: 'Payment cancelled', message: callback.ResultDesc || 'The payment was cancelled on the customer’s phone.' };
  if (code === 1037 || description.includes('timeout') || description.includes('no response')) return { state: 'timeout', title: 'No response from phone', message: callback.ResultDesc || 'The prompt expired before it was completed.' };
  return { state: 'failed', title: 'Payment not completed', message: callback?.ResultDesc || 'Safaricom could not complete the payment.' };
}

module.exports = { classifyCallback };
