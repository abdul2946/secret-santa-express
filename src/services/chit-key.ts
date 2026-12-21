import { createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "../db/index.ts";
import { chits, users } from "../db/schema.ts";

// Chits store a keyed hash of the receiver's id, so anyone browsing the database without
// CHIT_SECRET sees who has picked but never whom. Changing the secret orphans existing chits.
const secret = process.env.CHIT_SECRET;
if (!secret || secret.length < 32) throw new Error("CHIT_SECRET must be set to at least 32 characters");

export const receiverKey = (userId: number) => createHmac("sha256", secret).update(String(userId)).digest("hex");

/** Turn stored chits back into receiver ids, given every user id in the team (receivers are always teammates). */
export function decodeChits(rows: { giverId: number; receiverKey: string }[], teamUserIds: number[]) {
	const byKey = new Map(teamUserIds.map((id) => [receiverKey(id), id]));
	return rows.map((r) => {
		const receiverId = byKey.get(r.receiverKey);
		if (receiverId === undefined) throw new Error(`Chit of user ${r.giverId} matches no teammate; was CHIT_SECRET changed?`);
		return { giverId: r.giverId, receiverId };
	});
}

/** Every user in a team (active or not) and the team's chits, decoded. */
export async function loadTeamDraw(teamId: number) {
	const members = await db
		.select({ id: users.id, name: users.name, active: users.active })
		.from(users)
		.where(eq(users.teamId, teamId));
	const rows = await db
		.select({ giverId: chits.giverId, receiverKey: chits.receiverKey })
		.from(chits)
		.innerJoin(users, eq(users.id, chits.giverId))
		.where(eq(users.teamId, teamId));
	return { members, teamChits: decodeChits(rows, members.map((m) => m.id)) };
}
