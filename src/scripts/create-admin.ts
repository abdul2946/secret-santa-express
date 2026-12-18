// Usage: npm run create-admin -- "<name>" <phone> <password>
import { db } from "../db/index.ts";
import { users } from "../db/schema.ts";
import { phoneSchema } from "../controllers/user.controller.ts";
import { hashPassword } from "../utils/password-helper.ts";

const [name, phone, password] = process.argv.slice(2);
if (!name || !phone || !password || password.length < 8) {
	console.error('Usage: npm run create-admin -- "<name>" <phone> <password (8+ chars)>');
	process.exit(1);
}

await db.insert(users).values({
	name,
	phone: phoneSchema.parse(phone),
	password: await hashPassword(password),
	role: "admin",
});
console.log(`Admin "${name}" created.`);
