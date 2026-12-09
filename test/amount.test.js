const test = require('node:test');
const assert = require('node:assert/strict');
const { validateAmount } = require('../lib/amount');

test('validateAmount accepts whole numbers from 1 to 150000', () => {
  assert.equal(validateAmount(1), 1);
  assert.equal(validateAmount(10), 10);
  assert.equal(validateAmount(150000), 150000);
  assert.equal(validateAmount('50'), 50);
});

test('validateAmount rejects zero, negatives and amounts above 150000', () => {
  assert.equal(validateAmount(0), null);
  assert.equal(validateAmount(-5), null);
  assert.equal(validateAmount(150001), null);
});

test('validateAmount rejects fractions, text and missing values', () => {
  assert.equal(validateAmount(10.5), null);
  assert.equal(validateAmount('ten'), null);
  assert.equal(validateAmount(''), null);
  assert.equal(validateAmount(null), null);
  assert.equal(validateAmount(undefined), null);
  assert.equal(validateAmount(NaN), null);
});
