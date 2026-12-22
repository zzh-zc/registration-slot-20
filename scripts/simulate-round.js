const spy = require('../spyScenario');

const names = ['张三', '李四', '王五', '赵六', '孙七', '周八', '吴九', '郑十', '钱一', '陈二'];
let pool = spy.resetAgentPoolOrder();

console.log('=== 686夜巡 · 模拟一局（10人报满）===\n');

const players = [];
for (const name of names) {
	const agentId = spy.drawNextAgentId(pool);
	const g = spy.buildAssignment(agentId);
	players.push({ realName: name, ...g });
}

console.log('【报名成功 · 每人看到的弹窗】\n');
for (const p of players) {
	console.log(`真名：${p.realName} → 代号 ${p.agentCode}${p.agentName} · ${p.roleLabel}`);
	console.log(`  私有线索：${p.privateClue}${p.clueIsDecoy ? '（内奸假线报）' : ''}`);
	if (p.traitorHint) {
		console.log(`  ${p.traitorHint}`);
	}
	console.log('');
}

console.log('--- 群主按时间发公共线索 ---\n');
spy.PUBLIC_CLUES.forEach((c, i) => {
	console.log(`T+${(i + 1) * 10}min  ${c}`);
});
console.log('');

const truth = [...spy.TRAITOR_IDS].map((id) => spy.getAgent(id));
console.log('【主持人标准答案】内奸：', truth.map((a) => a.code + a.name).join('、'));
console.log('');

console.log('【忠臣视角 · 简推（三条公共到齐后）】');
console.log('1) 公共壹 → 两内奸同路线 → 盯「东线」上有两人是内奸的假设；');
console.log('2) 公共贰 → 两「冬」→ 结合代号表，②⑥⑨里恰有吴六、冯九两冬；');
console.log('3) 公共叁 → 棍1刀≥2 → ②用棍、⑥⑨用刀，与三条公共同时满足的只有 ②⑥⑨。');
console.log('（单条私有如「东线内奸过半」只会怀疑东线，无法单独定罪。）');