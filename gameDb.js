const spy = require('./spyScenario');

function migrateGameColumns(db) {
	const cols = db.prepare(`PRAGMA table_info(registrations)`).all().map((c) => c.name);
	if (!cols.includes('agent_id')) {
		db.exec(`ALTER TABLE registrations ADD COLUMN agent_id INTEGER`);
	}
	if (!cols.includes('game_role')) {
		db.exec(`ALTER TABLE registrations ADD COLUMN game_role TEXT`);
	}
	if (!cols.includes('private_clue')) {
		db.exec(`ALTER TABLE registrations ADD COLUMN private_clue TEXT`);
	}
	db.exec(`
    CREATE TABLE IF NOT EXISTS game_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      agent_pool_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

function loadPool(db) {
	const row = db.prepare(`SELECT agent_pool_json FROM game_state WHERE id = 1`).get();
	if (!row) {
		return null;
	}
	try {
		return JSON.parse(row.agent_pool_json);
	} catch {
		return null;
	}
}

function savePool(db, pool) {
	db.prepare(
		`INSERT INTO game_state (id, agent_pool_json, updated_at) VALUES (1, ?, datetime('now'))
     ON CONFLICT(id) DO UPDATE SET agent_pool_json = excluded.agent_pool_json, updated_at = excluded.updated_at`
	).run(JSON.stringify(pool));
}

function ensurePool(db) {
	let pool = loadPool(db);
	if (!pool || pool.length === 0) {
		pool = spy.resetAgentPoolOrder();
		savePool(db, pool);
	}
	return pool;
}

function resetGame(db) {
	const pool = spy.resetAgentPoolOrder();
	savePool(db, pool);
	return pool;
}

function assignNextAgent(db) {
	let pool = ensurePool(db);
	const agentId = spy.drawNextAgentId(pool);
	if (agentId == null) {
		return null;
	}
	savePool(db, pool);
	return spy.buildAssignment(agentId);
}

module.exports = {
	migrateGameColumns,
	ensurePool,
	resetGame,
	assignNextAgent,
	loadPool,
};