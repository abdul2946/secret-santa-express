// Usage: npm run create-admin -- "<name>" <email> <password>
import { db } from "../db/index.ts";
import { users } from "../db/schema.ts";
import { emailSchema } from "../controllers/user.controller.ts";
import { hashPassword } from "../utils/password-helper.ts";

const [name, email, password] = process.argv.slice(2);
if (!name || !email || !password || password.length < 8) {
	console.error('Usage: npm run create-admin -- "<name>" <email> <password (8+ chars)>');
	process.exit(1);
}

await db.insert(users).values({
	name,
	email: emailSchema.parse(email),
	password: await hashPassword(password),
	role: "admin",
});
console.log(`Admin "${name}" created.`);
