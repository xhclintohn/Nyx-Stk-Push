function normalizePhone(value) {
  const compact = String(value || '').trim().replace(/[\s().-]/g, '');
  if (/^\+254\d{9}$/.test(compact)) return compact.slice(1);
  if (/^254\d{9}$/.test(compact)) return compact;
  if (/^0\d{9}$/.test(compact)) return `254${compact.slice(1)}`;
  return null;
}

function maskPhone(value) {
  const phone = String(value || '');
  if (phone.length < 8) return '•••';
  return `${phone.slice(0, 6)}•••${phone.slice(-2)}`;
}

module.exports = { normalizePhone, maskPhone };
