import { ApiError } from "../utils/ApiResponse.ts";
import jwt from "jsonwebtoken";
import { eq } from "drizzle-orm";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { asyncHandler } from "../utils/async-handler.ts";
import { db } from "../db/index.ts";
import { users } from "../db/schema.ts";

type payload = {
	id: number;
};

declare global {
	namespace Express {
		interface Request {
			user?: typeof users.$inferSelect;
		}
	}
}

export const verifyJWT = asyncHandler(
	async (req: Request, res: Response, next: NextFunction) => {
		const token =
			req.cookies?.accessToken ||
			req.header("Authorization")?.replace("Bearer ", "");

		if (!token) {
			throw new ApiError(401, "Unauthorized request: No token provided");
		}

		let decodedToken: payload;
		try {
			decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET as string) as payload;
		} catch {
			throw new ApiError(401, "Invalid or expired access token");
		}

		const [foundUser] = await db
			.select()
			.from(users)
			.where(eq(users.id, decodedToken.id))
			.limit(1);

		if (!foundUser) {
			throw new ApiError(401, "Invalid Access Token: User not found");
		}

		req.user = foundUser;

		next();
	},
);

export const requireRole =
	(role: "admin" | "user"): RequestHandler =>
	(req, _res, next) =>
		next(req.user?.role === role ? undefined : new ApiError(403, "Forbidden"));
