function validateAmount(value) {
  const amount = Number(value);
  if (!Number.isInteger(amount) || amount < 1 || amount > 150000) return null;
  return amount;
}

module.exports = { validateAmount };
