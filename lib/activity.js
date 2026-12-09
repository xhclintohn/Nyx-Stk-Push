const MAX_ITEMS = 30;
const STATUS_TTL_MS = 30 * 60 * 1000;

const transactionStatuses = new Map();
const activityLog = [];

function pruneStatuses(now) {
  const at = now || Date.now();
  for (const [id, entry] of transactionStatuses) {
    if (at - entry.createdAt > STATUS_TTL_MS) transactionStatuses.delete(id);
  }
}

function setStatus(checkoutRequestId, entry) {
  pruneStatuses();
  transactionStatuses.set(checkoutRequestId, { ...entry, checkoutRequestId, createdAt: Date.now() });
}

function getStatus(checkoutRequestId) {
  pruneStatuses();
  return transactionStatuses.get(checkoutRequestId) || null;
}

function addActivity(entry) {
  activityLog.unshift({ ...entry, createdAt: Date.now() });
  if (activityLog.length > MAX_ITEMS) activityLog.pop();
}

function getActivity() {
  return activityLog.slice();
}

function clearAll() {
  transactionStatuses.clear();
  activityLog.length = 0;
}

module.exports = { MAX_ITEMS, STATUS_TTL_MS, setStatus, getStatus, addActivity, getActivity, pruneStatuses, clearAll };
