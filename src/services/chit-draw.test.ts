import { test } from "node:test";
import assert from "node:assert/strict";
import { chooseReceiver, withTeamLock } from "./chit-draw.ts";

test("every pick order completes with no self-assignments", () => {
	for (let size = 2; size <= 8; size++) {
		for (let run = 0; run < 500; run++) {
			const members = Array.from({ length: size }, (_, i) => i + 1);
			const order = [...members].sort(() => Math.random() - 0.5);
			const chits: { giverId: number; receiverId: number }[] = [];
			for (const giverId of order) {
				const receiverId = chooseReceiver(giverId, members, chits);
				assert.notEqual(receiverId, null, `stuck: size ${size}, order ${order}`);
				assert.notEqual(receiverId, giverId);
				chits.push({ giverId, receiverId: receiverId! });
			}
			assert.equal(new Set(chits.map((c) => c.receiverId)).size, size);
		}
	}
});

test("a team of one cannot draw", () => {
	assert.equal(chooseReceiver(1, [1], []), null);
});

test("concurrent picks in one team run one at a time, even after a failure", async () => {
	const log: string[] = [];
	const job = (name: string, fail = false) => async () => {
		log.push(`${name}:start`);
		await new Promise((r) => setTimeout(r, 5));
		log.push(`${name}:end`);
		if (fail) throw new Error(name);
	};
	await Promise.allSettled([withTeamLock(1, job("a", true)), withTeamLock(1, job("b")), withTeamLock(1, job("c"))]);
	assert.deepEqual(log, ["a:start", "a:end", "b:start", "b:end", "c:start", "c:end"]);
});
