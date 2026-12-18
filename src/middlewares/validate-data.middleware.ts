import type { Request, Response, NextFunction } from "express";
import { ZodError, ZodType } from "zod";
import { ApiError } from "../utils/ApiResponse";

export const REQUEST = {
	BODY: "body",
	QUERY: "query",
	PARAMS: "params",
};

export type ValidationSource = (typeof REQUEST)[keyof typeof REQUEST];

export const validateReq = (
	schema: ZodType,
	requestType: ValidationSource = REQUEST.BODY,
) => {
	return async (req: Request, res: Response, next: NextFunction) => {
		try {
			let dataToValidate: any;

			if (requestType === REQUEST.BODY) {
				dataToValidate = req.body;
			} else if (requestType === REQUEST.PARAMS) {
				dataToValidate = req.params;
			} else {
				dataToValidate = req.query;
			}

			dataToValidate = await schema.parseAsync(dataToValidate);

			if (requestType === REQUEST.QUERY) {
				Object.defineProperty(req, "query", {
					value: dataToValidate,
					writable: true,
					configurable: true,
					enumerable: true,
				});
			} else if (requestType === REQUEST.PARAMS) {
				Object.defineProperty(req, "params", {
					value: dataToValidate,
					writable: true,
					configurable: true,
					enumerable: true,
				});
			} else {
				req.body = dataToValidate;
			}

			next();
		} catch (error) {
			if (error instanceof ZodError) {
				const errorMessages = error.issues.map((issue) => {
					return `${issue.path.join(".")}: ${issue.message}`;
				});
				next(new ApiError(400, "Validation failed", errorMessages));
			} else {
				next(error);
			}
		}
	};
};

export const getQuery = <T>(req: Request) => req.query as unknown as T;
export const getBody = <T>(req: Request) => req.body as T;
export const getParams = <T>(req: Request) => req.params as unknown as T;
