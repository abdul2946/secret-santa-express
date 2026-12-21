import { test } from "node:test";
import assert from "node:assert/strict";

process.env.CHIT_SECRET = "test-secret-that-is-at-least-32-characters";
const { decodeChits, receiverKey } = await import("./chit-key.ts");

test("receiver keys hide the id and decode back to the right teammate", () => {
	const key = receiverKey(7);
	assert.match(key, /^[0-9a-f]{64}$/);
	assert.notEqual(receiverKey(7), receiverKey(8));
	assert.deepEqual(decodeChits([{ giverId: 3, receiverKey: key }], [3, 7, 9]), [{ giverId: 3, receiverId: 7 }]);
});

test("a key that matches no teammate fails loudly instead of being dropped", () => {
	assert.throws(() => decodeChits([{ giverId: 3, receiverKey: receiverKey(42) }], [3, 7]), /CHIT_SECRET/);
});
