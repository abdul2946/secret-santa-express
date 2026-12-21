import type { Request, Response } from "express";
import { randomBytes } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, isForeignKeyViolation, isUniqueViolation } from "../db/index.ts";
import { chits, teams, users } from "../db/schema.ts";
import { getBody, getParams } from "../middlewares/validate-data.middleware.ts";
import { withTeamLock } from "../services/chit-draw.ts";
import { asyncHandler } from "../utils/async-handler.ts";
import { ApiError, ApiResponse } from "../utils/ApiResponse.ts";
import { hashPassword } from "../utils/password-helper.ts";
import { phoneSchema, publicUser } from "./user.controller.ts";

export const createTeamSchema = z.object({ name: z.string().trim().min(1).max(100) });
export const addMemberSchema = z.object({ name: z.string().trim().min(1).max(100), phone: phoneSchema });
export const teamParamsSchema = z.object({ teamId: z.coerce.number().int().positive() });

export const userParamsSchema = z.object({ userId: z.coerce.number().int().positive() });

type TeamParams = z.infer<typeof teamParamsSchema>;

const generatePassword = () => randomBytes(6).toString("base64url"); // 8 chars, shown to the admin once

const findTeam = async (teamId: number) => {
	const [team] = await db.select().from(teams).where(eq(teams.id, teamId)).limit(1);
	if (!team) throw new ApiError(404, "Team not found");
	return team;
};

export const createTeam = asyncHandler(async (req: Request, res: Response) => {
	const { name } = getBody<z.infer<typeof createTeamSchema>>(req);
	try {
		const [team] = await db.insert(teams).values({ name }).returning();
		return res.status(201).json(new ApiResponse(201, team, "Team created"));
	} catch (err) {
		if (isUniqueViolation(err)) throw new ApiError(409, "A team with this name already exists");
		throw err;
	}
});

export const updateTeam = asyncHandler(async (req: Request, res: Response) => {
	const { teamId } = getParams<TeamParams>(req);
	const { name } = getBody<z.infer<typeof createTeamSchema>>(req);
	try {
		const [team] = await db.update(teams).set({ name }).where(eq(teams.id, teamId)).returning();
		if (!team) throw new ApiError(404, "Team not found");
		return res.json(new ApiResponse(200, team, "Team updated"));
	} catch (err) {
		if (isUniqueViolation(err)) throw new ApiError(409, "A team with this name already exists");
		throw err;
	}
});

// Only empty teams: deleting members would also destroy their accounts and draw results.
export const deleteTeam = asyncHandler(async (req: Request, res: Response) => {
	const { teamId } = getParams<TeamParams>(req);
	try {
		const [team] = await db.delete(teams).where(eq(teams.id, teamId)).returning();
		if (!team) throw new ApiError(404, "Team not found");
		return res.json(new ApiResponse(200, null, "Team deleted"));
	} catch (err) {
		if (isForeignKeyViolation(err)) throw new ApiError(409, "This team still has users. Remove them before deleting it.");
		throw err;
	}
});

export const listTeams = asyncHandler(async (_req: Request, res: Response) => {
	return res.json(new ApiResponse(200, await db.select().from(teams).orderBy(teams.name)));
});

export const addMember = asyncHandler(async (req: Request, res: Response) => {
	const { teamId } = getParams<TeamParams>(req);
	const { name, phone } = getBody<z.infer<typeof addMemberSchema>>(req);
	await findTeam(teamId);

	const password = generatePassword();
	const hashed = await hashPassword(password);
	const user = await withTeamLock(teamId, async () => {
		// Once everyone has picked, only the newcomer's own chit would be left for them.
		const [draw] = await db
			.select({ members: sql<number>`count(*)::int`, picked: sql<number>`count(${chits.id})::int` })
			.from(users)
			.leftJoin(chits, eq(chits.giverId, users.id))
			.where(eq(users.teamId, teamId));
		if (draw!.members > 0 && draw!.picked === draw!.members)
			throw new ApiError(409, "Everyone in this team has already picked; a new member would have no one to draw");

		try {
			const [created] = await db.insert(users).values({ name, phone, teamId, password: hashed }).returning();
			return created!;
		} catch (err) {
			if (isUniqueViolation(err)) throw new ApiError(409, "This phone number is already registered");
			throw err;
		}
	});
	return res.status(201).json(new ApiResponse(201, { user: publicUser(user), password }, "User created"));
});

// Only regular users: admins change their own password via /auth/password.
export const resetUserPassword = asyncHandler(async (req: Request, res: Response) => {
	const { userId } = getParams<z.infer<typeof userParamsSchema>>(req);

	const password = generatePassword();
	const [user] = await db
		.update(users)
		.set({ password: await hashPassword(password) })
		.where(and(eq(users.id, userId), eq(users.role, "user")))
		.returning();
	if (!user) throw new ApiError(404, "User not found");

	return res.json(new ApiResponse(200, { user: publicUser(user), password }, "Password reset"));
});

// Shows who has picked, never whom they picked.
export const listMembers = asyncHandler(async (req: Request, res: Response) => {
	const { teamId } = getParams<TeamParams>(req);
	await findTeam(teamId);

	const members = await db
		.select({
			id: users.id,
			name: users.name,
			phone: users.phone,
			hasPicked: sql<boolean>`${chits.id} is not null`,
		})
		.from(users)
		.leftJoin(chits, eq(chits.giverId, users.id))
		.where(eq(users.teamId, teamId))
		.orderBy(users.name);

	return res.json(new ApiResponse(200, members));
});
