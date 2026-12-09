const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizePhone, maskPhone } = require('../lib/phone');

test('normalizePhone accepts 07 numbers', () => {
  assert.equal(normalizePhone('0712345678'), '254712345678');
});

test('normalizePhone accepts 01 numbers', () => {
  assert.equal(normalizePhone('0112345678'), '254112345678');
});

test('normalizePhone accepts +254 numbers', () => {
  assert.equal(normalizePhone('+254712345678'), '254712345678');
});

test('normalizePhone accepts 254 numbers', () => {
  assert.equal(normalizePhone('254712345678'), '254712345678');
});

test('normalizePhone strips spaces, brackets and dashes', () => {
  assert.equal(normalizePhone('0712 345 678'), '254712345678');
  assert.equal(normalizePhone('(0712)-345-678'), '254712345678');
});

test('normalizePhone rejects short, long and non-Kenyan numbers', () => {
  assert.equal(normalizePhone('071234567'), null);
  assert.equal(normalizePhone('07123456789'), null);
  assert.equal(normalizePhone('+255712345678'), null);
  assert.equal(normalizePhone('not a number'), null);
  assert.equal(normalizePhone(''), null);
  assert.equal(normalizePhone(null), null);
  assert.equal(normalizePhone(undefined), null);
});

test('maskPhone hides the middle digits', () => {
  assert.equal(maskPhone('254712345678'), '254712•••78');
  assert.equal(maskPhone('123'), '•••');
});
