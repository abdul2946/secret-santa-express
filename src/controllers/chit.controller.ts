import type { Request, Response } from "express";
import { eq } from "drizzle-orm";
import { db, isUniqueViolation } from "../db/index.ts";
import { chits, users } from "../db/schema.ts";
import { chooseReceiver } from "../services/chit-draw.ts";
import { asyncHandler } from "../utils/async-handler.ts";
import { ApiError, ApiResponse } from "../utils/ApiResponse.ts";

export const pickChit = asyncHandler(async (req: Request, res: Response) => {
	const user = req.user!;
	if (!user.teamId) throw new ApiError(400, "You are not in a team");

	const members = await db
		.select({ id: users.id, name: users.name })
		.from(users)
		.where(eq(users.teamId, user.teamId));
	const teamChits = await db
		.select({ giverId: chits.giverId, receiverId: chits.receiverId })
		.from(chits)
		.innerJoin(users, eq(users.id, chits.giverId))
		.where(eq(users.teamId, user.teamId));

	if (teamChits.some((c) => c.giverId === user.id)) throw new ApiError(409, "You have already picked a chit");

	const receiverId = chooseReceiver(user.id, members.map((m) => m.id), teamChits);
	if (receiverId === null) throw new ApiError(400, "Not enough members in your team to draw");

	// shortcut: two picks at the same instant can both pass the checks above; the unique
	// constraints stop duplicates, but the last-picker guard can be bypassed. Fine for an office draw;
	// move to a serializable transaction (non-HTTP driver) if teams pick in bulk at once.
	try {
		await db.insert(chits).values({ giverId: user.id, receiverId });
	} catch (err) {
		if (isUniqueViolation(err)) throw new ApiError(409, "Someone picked at the same moment, please try again");
		throw err;
	}

	const receiver = members.find((m) => m.id === receiverId)!;
	return res.status(201).json(new ApiResponse(201, { receiver: { name: receiver.name } }, "Chit picked"));
});

export const myChit = asyncHandler(async (req: Request, res: Response) => {
	const [chit] = await db
		.select({ name: users.name })
		.from(chits)
		.innerJoin(users, eq(users.id, chits.receiverId))
		.where(eq(chits.giverId, req.user!.id))
		.limit(1);
	if (!chit) throw new ApiError(404, "You have not picked a chit yet");
	return res.json(new ApiResponse(200, { receiver: chit }));
});
