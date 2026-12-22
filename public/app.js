const form = document.getElementById('form');
const phoneInput = document.getElementById('phone');
const submitBtn = document.getElementById('submitBtn');
const resultEl = document.getElementById('result');
const remainingEl = document.getElementById('remaining');
const totalEl = document.getElementById('total');
const meterFill = document.getElementById('meterFill');

const STORAGE_KEY = 'registration_phone_v1';

function showResult(kind, text) {
  resultEl.classList.remove('hidden', 'success', 'fail', 'info');
  resultEl.classList.add(kind);
  resultEl.textContent = text;
}

async function refreshStatus() {
  const res = await fetch('/api/status');
  const data = await res.json();
  totalEl.textContent = data.total;
  remainingEl.textContent = data.remaining;
  const pct = data.total ? ((data.total - data.remaining) / data.total) * 100 : 0;
  meterFill.style.width = `${pct}%`;
  if (data.full) {
    submitBtn.disabled = true;
    submitBtn.textContent = '名额已满';
  }
}

async function lookupCachedPhone() {
  const cached = localStorage.getItem(STORAGE_KEY);
  if (!cached) {
    return;
  }
  phoneInput.value = cached;
  phoneInput.readOnly = true;
  submitBtn.disabled = true;
  try {
    const res = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: cached }),
    });
    const data = await res.json();
    if (data.alreadyRegistered) {
      showResult(
        data.success ? 'success' : 'fail',
        data.message + (data.createdAt ? `（${data.createdAt}）` : '')
      );
    }
  } catch {
    showResult('info', '已在本机记录手机号，请刷新后查看结果');
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (submitBtn.disabled) {
    return;
  }
  submitBtn.disabled = true;
  showResult('info', '提交中…');
  try {
    const res = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: phoneInput.value.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      showResult('fail', data.message || '提交失败');
      submitBtn.disabled = false;
      return;
    }
    localStorage.setItem(STORAGE_KEY, phoneInput.value.replace(/\D/g, '').slice(0, 11));
    phoneInput.readOnly = true;
    showResult(data.success ? 'success' : 'fail', data.message);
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
lookupCachedPhone();