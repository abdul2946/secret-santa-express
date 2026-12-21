import type { Request, Response } from "express";
import { randomBytes } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, isForeignKeyViolation, isUniqueViolation } from "../db/index.ts";
import { chits, teams, users } from "../db/schema.ts";
import { getBody, getParams } from "../middlewares/validate-data.middleware.ts";
import { strandsSomeone, withTeamLock } from "../services/chit-draw.ts";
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

export const setUserActiveSchema = z.object({ active: z.boolean() });
export const setTeamUsersActiveSchema = z.object({
	active: z.boolean(),
	// Leave out to change every user in the team.
	userIds: z.array(z.number().int().positive()).min(1).max(1000).optional(),
});

const STRANDED = "This change would leave a team member with only their own chit to pick";

// Active members and the chits drawn so far in a team.
const drawState = async (teamId: number) => {
	const members = await db
		.select({ id: users.id })
		.from(users)
		.where(and(eq(users.teamId, teamId), eq(users.active, true)));
	const teamChits = await db
		.select({ giverId: chits.giverId, receiverId: chits.receiverId })
		.from(chits)
		.innerJoin(users, eq(users.id, chits.giverId))
		.where(eq(users.teamId, teamId));
	return { memberIds: members.map((m) => m.id), teamChits };
};

// Only regular users; their team never changes, so it is safe to read before taking the team lock.
const findMember = async (userId: number) => {
	const [user] = await db
		.select()
		.from(users)
		.where(and(eq(users.id, userId), eq(users.role, "user")))
		.limit(1);
	if (!user?.teamId) throw new ApiError(404, "User not found");
	return { ...user, teamId: user.teamId };
};

// Someone who has picked or been picked holds up another person's gift, so they must stay.
const assertNotInDraw = (userId: number, teamChits: { giverId: number; receiverId: number }[]) => {
	if (teamChits.some((c) => c.giverId === userId || c.receiverId === userId))
		throw new ApiError(409, "This user has already picked or been picked, so they must stay in the draw");
};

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
		const { memberIds, teamChits } = await drawState(teamId);
		// 0 stands in for the new member's id (serial ids start at 1).
		if (strandsSomeone([...memberIds, 0], teamChits))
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

// Deactivated users stay in the team but neither pick nor get picked.
export const setUserActive = asyncHandler(async (req: Request, res: Response) => {
	const { userId } = getParams<z.infer<typeof userParamsSchema>>(req);
	const { active } = getBody<z.infer<typeof setUserActiveSchema>>(req);
	const member = await findMember(userId);

	const user = await withTeamLock(member.teamId, async () => {
		const { memberIds, teamChits } = await drawState(member.teamId);
		if (!active) assertNotInDraw(userId, teamChits);
		const others = memberIds.filter((id) => id !== userId);
		if (strandsSomeone(active ? [...others, userId] : others, teamChits)) throw new ApiError(409, STRANDED);

		const [updated] = await db.update(users).set({ active }).where(eq(users.id, userId)).returning();
		return updated!;
	});
	return res.json(new ApiResponse(200, publicUser(user), active ? "User activated" : "User deactivated"));
});

// Several users at once, or the whole team when userIds is left out. Users already in the draw
// can't be deactivated, so they are skipped and named in the reply instead of failing the batch.
export const setTeamUsersActive = asyncHandler(async (req: Request, res: Response) => {
	const { teamId } = getParams<TeamParams>(req);
	const { active, userIds } = getBody<z.infer<typeof setTeamUsersActiveSchema>>(req);
	await findTeam(teamId);

	const result = await withTeamLock(teamId, async () => {
		const team = await db
			.select({ id: users.id, name: users.name, active: users.active })
			.from(users)
			.where(and(eq(users.teamId, teamId), eq(users.role, "user")));
		if (userIds?.some((id) => !team.some((u) => u.id === id)))
			throw new ApiError(404, "Some selected users are not in this team");

		const { memberIds, teamChits } = await drawState(teamId);
		const chosen = team.filter((u) => (!userIds || userIds.includes(u.id)) && u.active !== active);
		const inDraw = (id: number) => teamChits.some((c) => c.giverId === id || c.receiverId === id);
		const skipped = active ? [] : chosen.filter((u) => inDraw(u.id));
		const changing = chosen.filter((u) => !skipped.includes(u)).map((u) => u.id);

		const next = active ? [...memberIds, ...changing] : memberIds.filter((id) => !changing.includes(id));
		if (strandsSomeone(next, teamChits)) throw new ApiError(409, STRANDED);

		if (changing.length > 0) await db.update(users).set({ active }).where(inArray(users.id, changing));
		return { updated: changing.length, skipped: skipped.map((u) => u.name) };
	});
	return res.json(new ApiResponse(200, result, `${result.updated} user(s) ${active ? "activated" : "deactivated"}`));
});

export const removeUser = asyncHandler(async (req: Request, res: Response) => {
	const { userId } = getParams<z.infer<typeof userParamsSchema>>(req);
	const member = await findMember(userId);

	await withTeamLock(member.teamId, async () => {
		const { memberIds, teamChits } = await drawState(member.teamId);
		assertNotInDraw(userId, teamChits);
		if (strandsSomeone(memberIds.filter((id) => id !== userId), teamChits)) throw new ApiError(409, STRANDED);
		await db.delete(users).where(eq(users.id, userId));
	});
	return res.json(new ApiResponse(200, null, "User removed"));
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
			active: users.active,
			hasPicked: sql<boolean>`${chits.id} is not null`,
		})
		.from(users)
		.leftJoin(chits, eq(chits.giverId, users.id))
		.where(eq(users.teamId, teamId))
		.orderBy(users.name);

	return res.json(new ApiResponse(200, members));
});
