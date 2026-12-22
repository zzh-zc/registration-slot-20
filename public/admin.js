const TOKEN_KEY = 'registration_stats_token_v1';
const POLL_MS = 5000;

const gate = document.getElementById('gate');
const dashboard = document.getElementById('dashboard');
const tokenInput = document.getElementById('token');
const loginBtn = document.getElementById('loginBtn');
const logoutBtn = document.getElementById('logoutBtn');
const gateError = document.getElementById('gateError');
const successList = document.getElementById('successList');
const emptyTip = document.getElementById('emptyTip');
const statUsed = document.getElementById('statUsed');
const statRemain = document.getElementById('statRemain');
const statFailed = document.getElementById('statFailed');
const copyNamesBtn = document.getElementById('copyNamesBtn');
const copyToast = document.getElementById('copyToast');

let pollTimer = null;
let lastSuccessList = [];
let copyToastTimer = null;

function showGateError(msg) {
  gateError.textContent = msg;
  gateError.classList.remove('hidden');
}

function clearGateError() {
  gateError.classList.add('hidden');
}

function getToken() {
  return sessionStorage.getItem(TOKEN_KEY) || '';
}

function setToken(t) {
  if (t) {
    sessionStorage.setItem(TOKEN_KEY, t);
  } else {
    sessionStorage.removeItem(TOKEN_KEY);
  }
}

function renderList(items) {
  successList.innerHTML = '';
  if (!items || items.length === 0) {
    emptyTip.classList.remove('hidden');
    return;
  }
  emptyTip.classList.add('hidden');
  for (const row of items) {
    const li = document.createElement('li');
    const nameSpan = document.createElement('span');
    nameSpan.textContent = row.name;
    const timeSpan = document.createElement('span');
    timeSpan.className = 'time';
    timeSpan.textContent = formatTime(row.createdAt);
    li.appendChild(nameSpan);
    li.appendChild(timeSpan);
    successList.appendChild(li);
  }
}

function formatTime(iso) {
  if (!iso) {
    return '';
  }
  const d = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z');
  if (Number.isNaN(d.getTime())) {
    return iso;
  }
  return d.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

async function fetchStats(token) {
  const res = await fetch(`/api/stats?_=${Date.now()}`, {
    cache: 'no-store',
    headers: { 'X-Stats-Token': token },
  });
  const data = await res.json();
  if (res.status === 401) {
    throw new Error(data.message || '口令错误');
  }
  if (!res.ok) {
    throw new Error(data.message || '加载失败');
  }
  return data;
}

async function refreshDashboard() {
  const token = getToken();
  if (!token) {
    return;
  }
  const data = await fetchStats(token);
  statUsed.textContent = String(data.used);
  statRemain.textContent = String(data.remaining);
  statFailed.textContent = String(data.failedAttempts);
  renderList(data.successList);
}

function openDashboard() {
  gate.classList.add('hidden');
  dashboard.classList.remove('hidden');
  if (pollTimer) {
    clearInterval(pollTimer);
  }
  pollTimer = setInterval(() => {
    refreshDashboard().catch(() => {});
  }, POLL_MS);
}

function closeDashboard() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  setToken('');
  dashboard.classList.add('hidden');
  gate.classList.remove('hidden');
  tokenInput.value = '';
}

async function tryLogin() {
  clearGateError();
  const token = tokenInput.value.trim();
  if (!token) {
    showGateError('请输入口令');
    return;
  }
  loginBtn.disabled = true;
  try {
    await fetchStats(token);
    setToken(token);
    openDashboard();
    await refreshDashboard();
  } catch (e) {
    showGateError(e.message || '验证失败');
  } finally {
    loginBtn.disabled = false;
  }
}

loginBtn.addEventListener('click', tryLogin);
tokenInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    tryLogin();
  }
});
logoutBtn.addEventListener('click', closeDashboard);

(async function boot() {
  const saved = getToken();
  if (!saved) {
    return;
  }
  try {
    await fetchStats(saved);
    openDashboard();
    await refreshDashboard();
  } catch {
    closeDashboard();
  }
})();