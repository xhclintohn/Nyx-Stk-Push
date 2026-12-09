const form = document.querySelector('#payment-form');
const phoneInput = document.querySelector('#phone');
const amountInput = document.querySelector('#amount');
const submitButton = document.querySelector('#submit-button');
const statusCard = document.querySelector('#status-card');
const statusTitle = document.querySelector('#status-title');
const statusMessage = document.querySelector('#status-message');
const environmentPill = document.querySelector('#environment-pill');
const finePrint = document.querySelector('#fine-print');
const footerMode = document.querySelector('#footer-mode');
const activityList = document.querySelector('#activity-list');
const refreshActivity = document.querySelector('#refresh-activity');
const checkoutIdRow = document.querySelector('#checkout-id-row');
const checkoutIdText = document.querySelector('#checkout-id-text');
const copyCheckoutId = document.querySelector('#copy-checkout-id');

const states = {
  idle: { icon: 'i', title: 'Ready when you are', message: 'Your payment status will appear here.' },
  loading: { icon: '…', title: 'Connecting to Daraja', message: 'Preparing your secure Till payment request.' },
  pending: { icon: '↗', title: 'Prompt sent to your phone', message: 'Approve the M-Pesa prompt on your phone to complete payment.' },
  successful: { icon: '✓', title: 'Payment successful', message: 'The Till payment was completed successfully.' },
  cancelled: { icon: '×', title: 'Payment cancelled', message: 'The payment was cancelled on the customer’s phone.' },
  insufficient: { icon: '!', title: 'Insufficient balance', message: 'The customer did not have enough M-Pesa balance.' },
  timeout: { icon: '⌛', title: 'No response from phone', message: 'The prompt expired before it was completed.' },
  failed: { icon: '!', title: 'Payment not completed', message: 'Safaricom could not complete the payment.' },
  error: { icon: '!', title: 'Could not start payment', message: 'Check the details and try again.' }
};

function setStatus(state, message) {
  const copy = states[state] || states.error;
  statusCard.dataset.state = state;
  statusCard.querySelector('.status-icon').textContent = copy.icon;
  statusTitle.textContent = copy.title;
  statusMessage.textContent = message || copy.message;
}

function formatActivityTime(timestamp) {
  return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(timestamp));
}

function renderActivity(items) {
  activityList.replaceChildren();
  if (!items.length) {
    const empty = document.createElement('p');
    empty.className = 'activity-empty';
    empty.textContent = 'No STK events in this session yet.';
    activityList.append(empty);
    return;
  }
  items.slice(0, 8).forEach((item) => {
    const row = document.createElement('div');
    row.className = 'activity-row';
    const marker = document.createElement('i');
    marker.className = `activity-marker ${item.state || 'pending'}`;
    const content = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = item.title || 'STK event';
    const message = document.createElement('p');
    message.textContent = item.message || 'Daraja event received.';
    const time = document.createElement('time');
    time.textContent = formatActivityTime(item.createdAt);
    content.append(title, message);
    row.append(marker, content, time);
    activityList.append(row);
  });
}

async function loadActivity() {
  try {
    const response = await fetch('/api/activity', { cache: 'no-store' });
    if (!response.ok) return;
    const result = await response.json();
    renderActivity(result.items || []);
  } catch { return; }
}

function setFieldError(id, message) {
  const field = document.querySelector(`#${id}`);
  const group = field.closest('.field-group');
  group.classList.toggle('invalid', Boolean(message));
  group.querySelector('.field-error').textContent = message || '';
}

function normalizePhone(value) {
  const compact = String(value || '').trim().replace(/[\s().-]/g, '');
  if (/^\+254\d{9}$/.test(compact)) return compact.slice(1);
  if (/^254\d{9}$/.test(compact)) return compact;
  if (/^0\d{9}$/.test(compact)) return `254${compact.slice(1)}`;
  return null;
}

function formatPhoneDisplay(value) {
  const digits = String(value || '').replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) {
    const rest = digits.slice(1).replace(/\D/g, '').slice(0, 12);
    return rest ? `+${rest}` : '+';
  }
  const only = digits.replace(/\D/g, '').slice(0, 12);
  if (only.startsWith('254')) return only.replace(/(\d{3})(\d{3})(\d{3})(\d{3})/, '$1 $2 $3 $4').trim();
  if (only.startsWith('0')) return only.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3').trim();
  return only;
}

function checkPhone() {
  const phone = normalizePhone(phoneInput.value);
  setFieldError('phone', phone ? '' : 'Enter a valid Kenyan mobile number.');
  phoneInput.closest('.input-wrap').classList.toggle('valid', Boolean(phone));
  return phone;
}

function checkAmount() {
  const amount = Number(amountInput.value);
  const ok = Number.isInteger(amount) && amount >= 1 && amount <= 150000;
  setFieldError('amount', ok ? '' : 'Enter a whole-number amount between KES 1 and KES 150,000.');
  return ok ? amount : null;
}

function validate() {
  const phone = checkPhone();
  const amount = checkAmount();
  return phone && amount ? { phone, amount } : null;
}

function showCheckoutId(checkoutRequestId) {
  if (!checkoutIdRow || !checkoutIdText || !checkoutRequestId) return;
  checkoutIdText.textContent = checkoutRequestId;
  checkoutIdRow.hidden = false;
}

async function pollStatus(checkoutRequestId) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    const response = await fetch(`/api/stk-status/${encodeURIComponent(checkoutRequestId)}`, { cache: 'no-store' });
    if (!response.ok) continue;
    const result = await response.json();
    setStatus(result.state, result.message);
    await loadActivity();
    if (result.state !== 'pending') return;
  }
  setStatus('timeout', 'No callback arrived before the monitoring window closed. Check the M-Pesa message or business statement.');
}

phoneInput.addEventListener('input', () => {
  const start = phoneInput.selectionStart;
  phoneInput.value = formatPhoneDisplay(phoneInput.value);
  if (start !== null) phoneInput.setSelectionRange(phoneInput.value.length, phoneInput.value.length);
  checkPhone();
});

amountInput.addEventListener('input', checkAmount);

document.querySelectorAll('.chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    amountInput.value = chip.dataset.amount;
    checkAmount();
    amountInput.focus();
  });
});

if (copyCheckoutId) {
  copyCheckoutId.addEventListener('click', async () => {
    const id = checkoutIdText.textContent;
    if (!id) return;
    try {
      await navigator.clipboard.writeText(id);
      copyCheckoutId.textContent = 'Copied';
      setTimeout(() => { copyCheckoutId.textContent = 'Copy ID'; }, 1400);
    } catch {
      copyCheckoutId.textContent = 'Select manually';
      setTimeout(() => { copyCheckoutId.textContent = 'Copy ID'; }, 1800);
    }
  });
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submitButton.disabled) return;
  const details = validate();
  if (!details) return;
  submitButton.disabled = true;
  submitButton.querySelector('.button-label').textContent = 'Sending prompt…';
  setStatus('loading');
  try {
    const response = await fetch('/api/stk-push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(details) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.message || 'The payment request could not be started.');
    setStatus('pending', result.message);
    showCheckoutId(result.checkoutRequestId);
    await loadActivity();
    if (result.checkoutRequestId) pollStatus(result.checkoutRequestId);
  } catch (error) {
    setStatus('error', error.message);
  } finally {
    submitButton.disabled = false;
    submitButton.querySelector('.button-label').textContent = 'Send STK prompt';
  }
});

refreshActivity.addEventListener('click', loadActivity);
loadActivity();

Promise.resolve(fetch('/api/config', { cache: 'no-store' })).then((response) => response.json()).then((config) => {
  const label = config.environment === 'production' ? 'Production · Till live' : 'Sandbox · Test mode';
  environmentPill.innerHTML = `<span class="status-dot"></span>${label}`;
  finePrint.textContent = config.environment === 'production' ? 'Live Daraja mode · CustomerBuyGoodsOnline · H.O./Store → Till' : 'Sandbox Daraja mode · Test credentials only';
  footerMode.textContent = config.environment === 'production' ? 'Daraja production · CustomerBuyGoodsOnline' : 'Daraja sandbox · Test mode';
}).catch(() => {
  environmentPill.innerHTML = '<span class="status-dot"></span>Mode unavailable';
  finePrint.textContent = 'Daraja environment could not be read.';
});
