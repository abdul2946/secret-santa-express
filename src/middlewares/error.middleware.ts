import type { ErrorRequestHandler } from "express";

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
	const statusCode = err.statusCode ?? err.status ?? 500;
	if (statusCode >= 500) console.error(err);
	res.status(statusCode).json({
		success: false,
		message: statusCode >= 500 ? "Internal Server Error" : err.message,
		errors: err.errors ?? [],
	});
};
