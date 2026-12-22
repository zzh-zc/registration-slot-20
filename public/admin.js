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
const copyPublicCluesBtn = document.getElementById('copyPublicCluesBtn');
const resetGameBtn = document.getElementById('resetGameBtn');
const publicClueList = document.getElementById('publicClueList');
const hostAnswer = document.getElementById('hostAnswer');

let pollTimer = null;
let lastSuccessList = [];
let lastPublicClues = [];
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
  lastSuccessList = items || [];
  copyNamesBtn.disabled = lastSuccessList.length === 0;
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
    const meta = document.createElement('div');
    meta.className = 'meta';
    const code =
      row.agentCode && row.agentName ? `${row.agentCode}${row.agentName}` : '—';
    const role =
      row.gameRole === 'traitor' ? '内奸' : row.gameRole === 'loyal' ? '忠臣' : '—';
    const decoy = row.gameRole === 'traitor' ? ' · 假线报' : '';
    meta.textContent = `代号 ${code} · ${role}${decoy}`;
    const timeSpan = document.createElement('span');
    timeSpan.className = 'time';
    timeSpan.textContent = formatTime(row.createdAt);
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'copy-one';
    copyBtn.textContent = '复制';
    copyBtn.addEventListener('click', () => copyText(row.name));
    li.appendChild(nameSpan);
    li.appendChild(timeSpan);
    li.appendChild(copyBtn);
    li.appendChild(meta);
    successList.appendChild(li);
  }
}

function showCopyToast() {
  copyToast.classList.remove('hidden');
  if (copyToastTimer) {
    clearTimeout(copyToastTimer);
  }
  copyToastTimer = setTimeout(() => {
    copyToast.classList.add('hidden');
  }, 2000);
}

async function copyText(text) {
  const value = String(text || '').trim();
  if (!value) {
    return;
  }
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(value);
    } else {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    showCopyToast();
  } catch {
    window.prompt('请手动复制：', value);
  }
}

function copyAllNames() {
  const lines = lastSuccessList.map((r) => r.name).filter(Boolean);
  if (lines.length === 0) {
    return;
  }
  copyText(lines.join('\n'));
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
  lastPublicClues = data.publicClues || [];
  renderPublicClues(lastPublicClues);
  if (data.organizer) {
    hostAnswer.textContent =
      '（仅组织者）内奸代号：' +
      (data.organizer.traitorAgentCodes || []).join('、') +
      ' · ' +
      (data.organizer.note || '');
  }
  renderList(data.successList);
}

function renderPublicClues(clues) {
  publicClueList.innerHTML = '';
  (clues || []).forEach((text) => {
    const li = document.createElement('li');
    li.textContent = text;
    publicClueList.appendChild(li);
  });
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
copyNamesBtn.addEventListener('click', copyAllNames);
copyPublicCluesBtn.addEventListener('click', () => {
  if (lastPublicClues.length === 0) {
    return;
  }
  copyText(lastPublicClues.join('\n\n'));
});
resetGameBtn.addEventListener('click', async () => {
  if (!window.confirm('确定清空所有报名并重新洗牌？')) {
    return;
  }
  const token = getToken();
  try {
    const res = await fetch('/api/game/reset', {
      method: 'POST',
      headers: { 'X-Stats-Token': token },
    });
    const data = await res.json();
    if (!res.ok) {
      window.alert(data.message || '重置失败');
      return;
    }
    await refreshDashboard();
    window.alert('已重置');
  } catch {
    window.alert('重置失败');
  }
});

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