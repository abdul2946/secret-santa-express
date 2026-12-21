import type { Request, Response } from "express";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/index.ts";
import { users } from "../db/schema.ts";
import { getBody } from "../middlewares/validate-data.middleware.ts";
import { asyncHandler } from "../utils/async-handler.ts";
import { ApiError, ApiResponse } from "../utils/ApiResponse.ts";
import { comparePassword, hashPassword } from "../utils/password-helper.ts";
import { genAccessToken } from "../utils/token-utils.ts";

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Invalid email address").max(254));

export const loginSchema = z.object({
	email: emailSchema,
	password: z.string().trim().min(1), // copying from the email often adds a trailing space or newline
});

export const changePasswordSchema = z.object({
	currentPassword: z.string().trim().min(1),
	newPassword: z.string().trim().min(8).max(72), // bcrypt ignores bytes past 72
});

const cookieOptions = {
	httpOnly: true,
	secure: true,
};

export const publicUser = ({ password, ...rest }: typeof users.$inferSelect) => rest;

export const login = asyncHandler(async (req: Request, res: Response) => {
	const { email, password } = getBody<z.infer<typeof loginSchema>>(req);

	const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
	if (!user || !(await comparePassword(password, user.password))) {
		throw new ApiError(401, "Invalid email or password");
	}

	const accessToken = genAccessToken(user);
	return res
		.cookie("accessToken", accessToken, cookieOptions)
		.json(new ApiResponse(200, { user: publicUser(user), accessToken }, "Logged in"));
});

export const logout = asyncHandler(async (_req: Request, res: Response) => {
	return res.clearCookie("accessToken", cookieOptions).json(new ApiResponse(200, null, "Logged out"));
});

export const me = asyncHandler(async (req: Request, res: Response) => {
	return res.json(new ApiResponse(200, publicUser(req.user!)));
});

export const changePassword = asyncHandler(async (req: Request, res: Response) => {
	const { currentPassword, newPassword } = getBody<z.infer<typeof changePasswordSchema>>(req);
	const user = req.user!;

	if (!(await comparePassword(currentPassword, user.password))) {
		throw new ApiError(400, "Current password is incorrect");
	}

	await db.update(users).set({ password: await hashPassword(newPassword) }).where(eq(users.id, user.id));
	return res.json(new ApiResponse(200, null, "Password changed"));
});
