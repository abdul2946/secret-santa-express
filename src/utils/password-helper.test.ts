import { test } from "node:test";
import assert from "node:assert/strict";
import { generatePassword } from "./password-helper.ts";

test("generated passwords are 8 chars with a capital, lowercase, number and special character", () => {
	for (let i = 0; i < 1000; i++) {
		const p = generatePassword();
		assert.equal(p.length, 8, p);
		assert.match(p, /[A-Z]/, p);
		assert.match(p, /[a-z]/, p);
		assert.match(p, /[0-9]/, p);
		assert.match(p, /[^A-Za-z0-9]/, p);
	}
});
