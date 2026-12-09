const test = require('node:test');
const assert = require('node:assert/strict');
const { classifyCallback } = require('../lib/callback');

test('classifyCallback maps ResultCode 0 to successful', () => {
  assert.deepEqual(classifyCallback({ ResultCode: 0, ResultDesc: 'The service request is processed successfully.' }), {
    state: 'successful',
    title: 'Payment successful',
    message: 'The Till payment was completed successfully.'
  });
});

test('classifyCallback maps 1032 and cancel wording to cancelled', () => {
  assert.equal(classifyCallback({ ResultCode: 1032, ResultDesc: 'Request cancelled by user' }).state, 'cancelled');
  assert.equal(classifyCallback({ ResultCode: 1031, ResultDesc: 'The user cancelled the transaction' }).state, 'cancelled');
});

test('classifyCallback maps insufficient balance wording to insufficient', () => {
  assert.equal(classifyCallback({ ResultCode: 2001, ResultDesc: 'Insufficient balance' }).state, 'insufficient');
  assert.equal(classifyCallback({ ResultCode: 2001, ResultDesc: 'The balance is insufficient for the transaction' }).state, 'insufficient');
});

test('classifyCallback maps 1037 and timeout wording to timeout', () => {
  assert.equal(classifyCallback({ ResultCode: 1037, ResultDesc: 'DS timeout' }).state, 'timeout');
  assert.equal(classifyCallback({ ResultCode: 9999, ResultDesc: 'No response from the phone' }).state, 'timeout');
});

test('classifyCallback maps anything else to failed and keeps the description', () => {
  const result = classifyCallback({ ResultCode: 500, ResultDesc: 'Something went wrong' });
  assert.equal(result.state, 'failed');
  assert.equal(result.message, 'Something went wrong');
});

test('classifyCallback handles missing or empty callbacks as failed', () => {
  assert.equal(classifyCallback({}).state, 'failed');
  assert.equal(classifyCallback(null).state, 'failed');
  assert.equal(classifyCallback(undefined).state, 'failed');
});
