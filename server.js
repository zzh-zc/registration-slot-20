const express = require('express');
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const gameDb = require('./gameDb');
const spy = require('./spyScenario');

const PORT = Number(process.env.PORT) || 3000;
const TOTAL_SLOTS = Number(process.env.TOTAL_SLOTS) || 10;
const SUCCESS_RATE = Number(process.env.SUCCESS_RATE) || 0.65;
const FAIL_DRAW_MESSAGE = '报名失败，找686领鸡蛋';
const STATS_TOKEN = process.env.STATS_TOKEN || 'changeme';
const DB_PATH =
	process.env.DB_PATH ||
	path.join(process.env.VERCEL ? '/tmp' : __dirname, 'data', 'registrations.db');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const app = express();
app.use(express.json({ limit: '4kb' }));
app.use('/api', (_req, res, next) => {
	res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
	next();
});
app.use(express.static(path.join(__dirname, 'public')));

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.exec(`
  CREATE TABLE IF NOT EXISTS registrations (
    name TEXT PRIMARY KEY,
    status TEXT NOT NULL CHECK (status IN ('success', 'failed')),
    message TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_reg_status ON registrations(status);
`);

migratePhoneColumnIfNeeded(db);
gameDb.migrateGameColumns(db);
gameDb.ensurePool(db);

const countSuccess = db.prepare(`SELECT COUNT(*) AS n FROM registrations WHERE status = 'success'`);
const findByName = db.prepare(
	`SELECT name, status, message, created_at, agent_id, game_role, private_clue FROM registrations WHERE name = ?`
);
const insertRegistration = db.prepare(
	`INSERT INTO registrations (name, status, message, agent_id, game_role, private_clue) VALUES (?, ?, ?, ?, ?, ?)`
);
const listSuccessRegistrations = db.prepare(
	`SELECT name, created_at AS createdAt, agent_id AS agentId, game_role AS gameRole, private_clue AS privateClue
   FROM registrations WHERE status = 'success' ORDER BY created_at ASC`
);
const countFailed = db.prepare(`SELECT COUNT(*) AS n FROM registrations WHERE status = 'failed'`);

function migratePhoneColumnIfNeeded(database) {
	const cols = database.prepare(`PRAGMA table_info(registrations)`).all();
	const hasPhone = cols.some((c) => c.name === 'phone');
	const hasName = cols.some((c) => c.name === 'name');
	if (hasPhone && !hasName) {
		database.exec(`ALTER TABLE registrations RENAME COLUMN phone TO name`);
	}
}

function normalizeName(raw) {
	if (raw == null) {
		return null;
	}
	const s = String(raw).trim().replace(/\s+/g, ' ');
	if (s.length < 1 || s.length > 20) {
		return null;
	}
	if (!/[\u4e00-\u9fa5a-zA-Z0-9]/.test(s)) {
		return null;
	}
	return s;
}

function resolveNameFromBody(body) {
	if (!body || typeof body !== 'object' || body.name == null) {
		return null;
	}
	return normalizeName(body.name);
}

function remainingSlots() {
	const used = countSuccess.get().n;
	return Math.max(0, TOTAL_SLOTS - used);
}

function rollSuccess() {
	return Math.random() < SUCCESS_RATE;
}

function readStatsToken(req) {
	const header = req.get('x-stats-token');
	if (header && String(header).trim()) {
		return String(header).trim();
	}
	const q = req.query && req.query.token;
	if (q != null && String(q).trim()) {
		return String(q).trim();
	}
	return null;
}

function isStatsAuthorized(req) {
	const token = readStatsToken(req);
	return token != null && token === STATS_TOKEN;
}

function gamePayloadFromRow(row) {
	if (!row || row.status !== 'success' || row.agent_id == null) {
		return null;
	}
	const base = spy.buildAssignment(row.agent_id);
	if (!base) {
		return null;
	}
	return {
		...base,
		privateClue: row.private_clue,
		clueIsDecoy: row.game_role === 'traitor',
		traitorHint:
			row.game_role === 'traitor'
				? '你是内奸。上方线报是假的，可在群里带节奏；勿承认身份，也勿说「我收到的是假线索」。'
				: null,
	};
}

function attachGameToResponse(body, row) {
	const game = gamePayloadFromRow(row);
	if (game) {
		body.game = game;
	}
	return body;
}

app.get('/api/stats', (req, res) => {
	if (!isStatsAuthorized(req)) {
		return res.status(401).json({ ok: false, message: '统计口令错误或未提供' });
	}
	const used = countSuccess.get().n;
	res.json({
		ok: true,
		total: TOTAL_SLOTS,
		used,
		remaining: remainingSlots(),
		failedAttempts: countFailed.get().n,
		successList: listSuccessRegistrations.all().map((row) => {
			const agent = row.agentId ? spy.getAgent(row.agentId) : null;
			return {
				...row,
				agentCode: agent ? agent.code : null,
				agentName: agent ? agent.name : null,
			};
		}),
		scenarioTitle: spy.SCENARIO_TITLE,
		publicClues: spy.PUBLIC_CLUES,
		organizer: spy.organizerAnswer(),
	});
});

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

app.post('/api/game/reset', (req, res) => {
	if (!isStatsAuthorized(req)) {
		return res.status(401).json({ ok: false, message: '统计口令错误或未提供' });
	}
	db.exec(`DELETE FROM registrations`);
	gameDb.resetGame(db);
	res.json({ ok: true, message: '已清空报名并重新洗牌代号池' });
});

app.post('/api/register', (req, res) => {
	const name = resolveNameFromBody(req.body);
	if (!name) {
		return res.status(400).json({
			ok: false,
			code: 'INVALID_NAME',
			message: '请输入 1～20 个字的姓名',
		});
	}

	const existing = findByName.get(name);
	if (existing) {
		const failed = existing.status !== 'success';
		return res.json(
			attachGameToResponse(
				{
					ok: true,
					alreadyRegistered: true,
					success: existing.status === 'success',
					status: existing.status,
					message: existing.message,
					failPopup: failed && existing.message === FAIL_DRAW_MESSAGE,
					createdAt: existing.created_at,
					remaining: remainingSlots(),
				},
				existing
			)
		);
	}

	if (countSuccess.get().n >= TOTAL_SLOTS) {
		try {
			insertRegistration.run(name, 'failed', '名额已满，感谢关注');
		} catch (e) {
			const again = findByName.get(name);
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
		let assignment;
		try {
			assignment = db.transaction(() => {
				const next = gameDb.assignNextAgent(db);
				if (!next) {
					const err = new Error('NO_AGENT');
					err.code = 'NO_AGENT';
					throw err;
				}
				insertRegistration.run(
					name,
					'success',
					'报名成功！请查看你的身份与线索。',
					next.agentId,
					next.role,
					next.privateClue
				);
				return next;
			})();
		} catch (e) {
			if (e.code === 'NO_AGENT') {
				return res.status(503).json({
					ok: false,
					message: '本局夜巡代号已分配完毕，请联系组织者重置活动',
				});
			}
			const again = findByName.get(name);
			if (again) {
				return res.json(
					attachGameToResponse(
						{
							ok: true,
							alreadyRegistered: true,
							success: again.status === 'success',
							status: again.status,
							message: again.message,
							createdAt: again.created_at,
							remaining: remainingSlots(),
						},
						again
					)
				);
			}
			if (countSuccess.get().n >= TOTAL_SLOTS) {
				insertRegistration.run(name, 'failed', '名额已满，感谢关注');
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
		const row = findByName.get(name);
		return res.json(
			attachGameToResponse(
				{
					ok: true,
					alreadyRegistered: false,
					success: true,
					status: 'success',
					message: '报名成功！请查看你的身份与线索。',
					remaining: remainingSlots(),
				},
				row
			)
		);
	}

	insertRegistration.run(name, 'failed', FAIL_DRAW_MESSAGE);
	return res.json({
		ok: true,
		alreadyRegistered: false,
		success: false,
		status: 'failed',
		message: FAIL_DRAW_MESSAGE,
		failPopup: true,
		remaining: remainingSlots(),
	});
});

app.listen(PORT, () => {
	// eslint-disable-next-line no-console
	console.log(`Registration app: http://localhost:${PORT}`);
});