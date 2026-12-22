const form = document.getElementById('form');
const nameInput = document.getElementById('name');
const submitBtn = document.getElementById('submitBtn');
const resultEl = document.getElementById('result');
const remainingEl = document.getElementById('remaining');
const totalEl = document.getElementById('total');
const meterFill = document.getElementById('meterFill');

const STORAGE_KEY = 'registration_name_v1';
const LEGACY_PHONE_STORAGE_KEY = 'registration_phone_v1';

try {
  localStorage.removeItem(LEGACY_PHONE_STORAGE_KEY);
} catch {
  /* ignore */
}
const STATUS_POLL_MS = 4000;
let hasLocalRegistration = false;

const failModal = document.getElementById('failModal');
const failModalText = document.getElementById('failModalText');
const failModalOk = document.getElementById('failModalOk');

function showFailModal(text) {
  failModalText.textContent = text || '报名失败，找686领鸡蛋';
  failModal.classList.remove('hidden');
}

function hideFailModal() {
  failModal.classList.add('hidden');
}

failModalOk.addEventListener('click', hideFailModal);
failModal.querySelector('.modal-mask').addEventListener('click', hideFailModal);

function showResult(kind, text) {
  resultEl.classList.remove('hidden', 'success', 'fail', 'info');
  resultEl.classList.add(kind);
  resultEl.textContent = text;
}

async function refreshStatus() {
  const res = await fetch(`/api/status?_=${Date.now()}`, { cache: 'no-store' });
  const data = await res.json();
  totalEl.textContent = data.total;
  remainingEl.textContent = data.remaining;
  const pct = data.total ? ((data.total - data.remaining) / data.total) * 100 : 0;
  meterFill.style.width = `${pct}%`;
  if (data.full && !hasLocalRegistration) {
    submitBtn.disabled = true;
    submitBtn.textContent = '名额已满';
  }
}

async function lookupCachedName() {
  const cached = localStorage.getItem(STORAGE_KEY);
  if (!cached) {
    return;
  }
  hasLocalRegistration = true;
  nameInput.value = cached;
  nameInput.readOnly = true;
  submitBtn.disabled = true;
  try {
    const res = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: cached }),
    });
    const data = await res.json();
    if (data.alreadyRegistered) {
      showResult(
        data.success ? 'success' : 'fail',
        data.message + (data.createdAt ? `（${data.createdAt}）` : '')
      );
      if (!data.success && data.failPopup) {
        showFailModal(data.message);
      }
    }
  } catch {
    showResult('info', '已在本机记录姓名，请刷新后查看结果');
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (submitBtn.disabled) {
    return;
  }
  submitBtn.disabled = true;
  showResult('info', '提交中…');
  const name = nameInput.value.trim().replace(/\s+/g, ' ');
  if (!name || name.length > 20) {
    showResult('fail', '请输入 1～20 个字的姓名');
    submitBtn.disabled = false;
    return;
  }
  try {
    const res = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (!res.ok) {
      showResult('fail', data.message || '提交失败');
      submitBtn.disabled = false;
      return;
    }
    hasLocalRegistration = true;
    localStorage.setItem(STORAGE_KEY, name);
    nameInput.readOnly = true;
    showResult(data.success ? 'success' : 'fail', data.message);
    if (!data.success && data.failPopup) {
      showFailModal(data.message);
    }
    await refreshStatus();
    if (!data.success && !data.alreadyRegistered) {
      submitBtn.textContent = '已参与';
    } else if (data.alreadyRegistered) {
      submitBtn.textContent = '已报名';
    } else {
      submitBtn.textContent = '报名成功';
    }
  } catch {
    showResult('fail', '网络异常，请稍后重试');
    submitBtn.disabled = false;
  }
});

refreshStatus().catch(() => {
  remainingEl.textContent = '?';
});
setInterval(() => {
  refreshStatus().catch(() => {});
}, STATUS_POLL_MS);
lookupCachedName();