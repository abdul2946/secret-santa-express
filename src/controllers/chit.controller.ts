import type { Request, Response } from "express";
import { and, eq } from "drizzle-orm";
import { db, isUniqueViolation } from "../db/index.ts";
import { chits, users } from "../db/schema.ts";
import { chooseReceiver, withTeamLock } from "../services/chit-draw.ts";
import { asyncHandler } from "../utils/async-handler.ts";
import { ApiError, ApiResponse } from "../utils/ApiResponse.ts";

export const pickChit = asyncHandler(async (req: Request, res: Response) => {
	const user = req.user!;
	const teamId = user.teamId;
	if (!teamId) throw new ApiError(400, "You are not in a team");
	if (!user.active) throw new ApiError(403, "You have been removed from this draw");

	// Picks in a team run one at a time, so no concurrent pick can strand the last picker with their own chit.
	const receiver = await withTeamLock(teamId, async () => {
		const members = await db
			.select({ id: users.id, name: users.name })
			.from(users)
			.where(and(eq(users.teamId, teamId), eq(users.active, true)));
		const teamChits = await db
			.select({ giverId: chits.giverId, receiverId: chits.receiverId })
			.from(chits)
			.innerJoin(users, eq(users.id, chits.giverId))
			.where(eq(users.teamId, teamId));

		if (teamChits.some((c) => c.giverId === user.id)) throw new ApiError(409, "You have already picked a chit");

		const receiverId = chooseReceiver(user.id, members.map((m) => m.id), teamChits);
		if (receiverId === null) throw new ApiError(400, "Not enough members in your team to draw");

		try {
			await db.insert(chits).values({ giverId: user.id, receiverId });
		} catch (err) {
			if (isUniqueViolation(err)) throw new ApiError(409, "Someone picked at the same moment, please try again");
			throw err;
		}
		return members.find((m) => m.id === receiverId)!;
	});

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
