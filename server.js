const express = require('express');
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const PORT = Number(process.env.PORT) || 3000;
const TOTAL_SLOTS = Number(process.env.TOTAL_SLOTS) || 20;
const SUCCESS_RATE = Number(process.env.SUCCESS_RATE) || 0.9;
const DB_PATH =
	process.env.DB_PATH ||
	path.join(process.env.VERCEL ? '/tmp' : __dirname, 'data', 'registrations.db');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const app = express();
app.use(express.json({ limit: '4kb' }));
app.use(express.static(path.join(__dirname, 'public')));

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.exec(`
  CREATE TABLE IF NOT EXISTS registrations (
    phone TEXT PRIMARY KEY,
    status TEXT NOT NULL CHECK (status IN ('success', 'failed')),
    message TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_reg_status ON registrations(status);
`);

const countSuccess = db.prepare(`SELECT COUNT(*) AS n FROM registrations WHERE status = 'success'`);
const findByPhone = db.prepare(`SELECT phone, status, message, created_at FROM registrations WHERE phone = ?`);
const insertRegistration = db.prepare(
	`INSERT INTO registrations (phone, status, message) VALUES (?, ?, ?)`
);

function normalizePhone(raw) {
	if (raw == null) {
		return null;
	}
	const digits = String(raw).replace(/\D/g, '');
	if (!/^1\d{10}$/.test(digits)) {
		return null;
	}
	return digits;
}

function remainingSlots() {
	const used = countSuccess.get().n;
	return Math.max(0, TOTAL_SLOTS - used);
}

function rollSuccess() {
	return Math.random() < SUCCESS_RATE;
}

app.get('/api/status', (_req, res) => {
	const used = countSuccess.get().n;
	res.json({
		total: TOTAL_SLOTS,
		used,
		remaining: remainingSlots(),
		full: used >= TOTAL_SLOTS,
		successRate: SUCCESS_RATE,
	});
});

app.post('/api/register', (req, res) => {
	const phone = normalizePhone(req.body && req.body.phone);
	if (!phone) {
		return res.status(400).json({
			ok: false,
			code: 'INVALID_PHONE',
			message: '请输入有效的 11 位大陆手机号',
		});
	}

	const existing = findByPhone.get(phone);
	if (existing) {
		return res.json({
			ok: true,
			alreadyRegistered: true,
			success: existing.status === 'success',
			status: existing.status,
			message: existing.message,
			createdAt: existing.created_at,
			remaining: remainingSlots(),
		});
	}

	if (countSuccess.get().n >= TOTAL_SLOTS) {
		try {
			insertRegistration.run(phone, 'failed', '名额已满，感谢关注');
		} catch (e) {
			const again = findByPhone.get(phone);
			if (again) {
				return res.json({
					ok: true,
					alreadyRegistered: true,
					success: again.status === 'success',
					status: again.status,
					message: again.message,
					createdAt: again.created_at,
					remaining: 0,
				});
			}
			throw e;
		}
		return res.json({
			ok: true,
			alreadyRegistered: false,
			success: false,
			status: 'failed',
			message: '名额已满，感谢关注',
			remaining: 0,
		});
	}

	const won = rollSuccess();
	if (won) {
		try {
			insertRegistration.run(phone, 'success', '报名成功！');
		} catch (e) {
			const again = findByPhone.get(phone);
			if (again) {
				return res.json({
					ok: true,
					alreadyRegistered: true,
					success: again.status === 'success',
					status: again.status,
					message: again.message,
					createdAt: again.created_at,
					remaining: remainingSlots(),
				});
			}
			if (countSuccess.get().n >= TOTAL_SLOTS) {
				insertRegistration.run(phone, 'failed', '名额已满，感谢关注');
				return res.json({
					ok: true,
					alreadyRegistered: false,
					success: false,
					status: 'failed',
					message: '名额已满，感谢关注',
					remaining: 0,
				});
			}
			throw e;
		}
		return res.json({
			ok: true,
			alreadyRegistered: false,
			success: true,
			status: 'success',
			message: '报名成功！',
			remaining: remainingSlots(),
		});
	}

	insertRegistration.run(phone, 'failed', '报名未成功，请下次再试（本手机号已参与，不可重复提交）');
	return res.json({
		ok: true,
		alreadyRegistered: false,
		success: false,
		status: 'failed',
		message: '报名未成功，请下次再试（本手机号已参与，不可重复提交）',
		remaining: remainingSlots(),
	});
});

app.listen(PORT, () => {
	// eslint-disable-next-line no-console
	console.log(`Registration app: http://localhost:${PORT}`);
});