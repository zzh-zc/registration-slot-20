/**
 * 「686夜巡」——10 个固定代号，每局内奸为 ②⑥⑨（小钱、吴六、冯九）。
 * 单条私有线索无法点名内奸；配合三条公共线索可唯一推出三人。
 */
const AGENTS = [
	{ id: 1, code: '①', name: '老赵', route: '东', season: '春', tool: '手电' },
	{ id: 2, code: '②', name: '小钱', route: '东', season: '夏', tool: '棍' },
	{ id: 3, code: '③', name: '阿孙', route: '西', season: '春', tool: '刀' },
	{ id: 4, code: '④', name: '老李', route: '西', season: '秋', tool: '手电' },
	{ id: 5, code: '⑤', name: '周五', route: '南', season: '夏', tool: '棍' },
	{ id: 6, code: '⑥', name: '吴六', route: '南', season: '冬', tool: '刀' },
	{ id: 7, code: '⑦', name: '郑七', route: '北', season: '秋', tool: '棍' },
	{ id: 8, code: '⑧', name: '王八', route: '北', season: '冬', tool: '手电' },
	{ id: 9, code: '⑨', name: '冯九', route: '东', season: '冬', tool: '刀' },
	{ id: 10, code: '⑩', name: '陈十', route: '西', season: '夏', tool: '手电' },
];

const TRAITOR_IDS = new Set([2, 6, 9]);

/** 内奸专属：形同忠臣格式，但内容为假线报（仅本人可见，用于带节奏） */
const TRAITOR_FALSE_CLUES = {
	2: '你不是内奸。三名内奸的巡更路线互不相同。',
	6: '你不是内奸。内奸中，持「棍」的至少两人。',
	9: '你不是内奸。内奸中入职于「冬」季的恰好一人。',
};

/** 忠臣专属线索（按代号 id） */
const LOYAL_PRIVATE_CLUES = {
	1: '你不是内奸。内奸三人的入职季节中，没有「春」季。',
	3: '你不是内奸。西线（西）四位执夜人里，内奸一个都没有。',
	4: '你不是内奸。内奸里持「手电」的至多一人。',
	5: '你不是内奸。东线执夜者中，内奸人数超过一半。',
	7: '你不是内奸。内奸中，「秋」季与「夏」季入职者合计至多一人。',
	8: '你不是内奸。你与所有内奸的巡更路线都不同。',
	10: '你不是内奸。内奸中至少两人手持「刀」。',
};

/** 群主隔段时间发布 */
const PUBLIC_CLUES = [
	'【公共线索·壹】内奸中，恰好有两人巡更路线相同（同属一条线）。',
	'【公共线索·贰】内奸三人中，入职于「冬」季的恰好两人。',
	'【公共线索·叁】内奸中，持「棍」的恰好一人；持「刀」的至少两人。',
];

const SCENARIO_TITLE = '686夜巡·忠奸迷雾';

function getAgent(id) {
	return AGENTS.find((a) => a.id === id) || null;
}

function isTraitor(agentId) {
	return TRAITOR_IDS.has(agentId);
}

function buildAssignment(agentId) {
	const agent = getAgent(agentId);
	if (!agent) {
		return null;
	}
	const traitor = isTraitor(agentId);
	return {
		scenarioTitle: SCENARIO_TITLE,
		agentId: agent.id,
		agentCode: agent.code,
		agentName: agent.name,
		role: traitor ? 'traitor' : 'loyal',
		roleLabel: traitor ? '内奸' : '忠臣',
		privateClue: traitor
			? TRAITOR_FALSE_CLUES[agentId]
			: LOYAL_PRIVATE_CLUES[agentId] || '你不是内奸。请等待群主发布公共线索。',
		clueIsDecoy: traitor,
		traitorHint: traitor
			? '你是内奸。上方线报是假的，可在群里带节奏；勿承认身份，也勿说「我收到的是假线索」。'
			: null,
	};
}

/** 组织者答案（仅统计页展示） */
function organizerAnswer() {
	return {
		traitorAgentCodes: [...TRAITOR_IDS].map((id) => getAgent(id).code + getAgent(id).name),
		traitorNames: [...TRAITOR_IDS].map((id) => getAgent(id).name),
		publicClues: PUBLIC_CLUES,
		note: '忠臣请到齐后隔段时间发一条公共线索；三条发完再开启讨论指认。',
	};
}

module.exports = {
	AGENTS,
	TRAITOR_IDS,
	PUBLIC_CLUES,
	SCENARIO_TITLE,
	getAgent,
	buildAssignment,
	organizerAnswer,
	resetAgentPoolOrder,
	drawNextAgentId,
};

function resetAgentPoolOrder() {
	const ids = AGENTS.map((a) => a.id);
	for (let i = ids.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[ids[i], ids[j]] = [ids[j], ids[i]];
	}
	return ids;
}

function drawNextAgentId(pool) {
	return pool.length > 0 ? pool.shift() : null;
}