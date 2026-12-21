import { test } from "node:test";
import assert from "node:assert/strict";
import { chooseReceiver, strandsSomeone, withTeamLock } from "./chit-draw.ts";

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

test("strandsSomeone flags only a stuck last picker once the draw has started", () => {
	assert.equal(strandsSomeone([1], []), false); // lone member before any pick can still wait for teammates
	assert.equal(strandsSomeone([1, 2, 3], [{ giverId: 2, receiverId: 1 }]), false); // 1 and 3 can still swap
	// 2 and 3 swapped: 1 is left with only their own chit.
	assert.equal(strandsSomeone([1, 2, 3], [{ giverId: 2, receiverId: 3 }, { giverId: 3, receiverId: 2 }]), true);
	// Joining after everyone picked.
	assert.equal(strandsSomeone([1, 2, 0], [{ giverId: 1, receiverId: 2 }, { giverId: 2, receiverId: 1 }]), true);
});

test("members leaving mid-draw never strand anyone when strandsSomeone allows it", () => {
	for (let run = 0; run < 2000; run++) {
		let members = Array.from({ length: 2 + Math.floor(Math.random() * 6) }, (_, i) => i + 1);
		const chits: { giverId: number; receiverId: number }[] = [];
		while (true) {
			const pickers = members.filter((id) => !chits.some((c) => c.giverId === id));
			if (pickers.length === 0) break;
			// Sometimes try to drop someone not yet in any chit, as the admin endpoints allow.
			const free = members.filter((id) => !chits.some((c) => c.giverId === id || c.receiverId === id));
			const leaver = free[Math.floor(Math.random() * free.length)];
			if (leaver !== undefined && Math.random() < 0.3) {
				const next = members.filter((id) => id !== leaver);
				if (!strandsSomeone(next, chits)) members = next;
				continue;
			}
			const giverId = pickers[Math.floor(Math.random() * pickers.length)]!;
			const receiverId = chooseReceiver(giverId, members, chits);
			if (receiverId === null) {
				assert.equal(members.length, 1, `stuck with members ${members}`); // only a lone member before any pick
				break;
			}
			chits.push({ giverId, receiverId });
		}
	}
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
