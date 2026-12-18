import { test } from "node:test";
import assert from "node:assert/strict";
import { chooseReceiver } from "./chit-draw.ts";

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
