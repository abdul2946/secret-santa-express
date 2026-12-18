class ApiResponse<T = any> {
	statusCode: number;
	data: T;
	message: string;
	success: boolean;

	constructor(statusCode: number, data: T, message: string = "Successful") {
		this.statusCode = statusCode;
		this.data = data;
		this.message = message;
		this.success = statusCode < 400;
	}
}

export { ApiResponse };

class ApiError extends Error {
	statusCode: number;
	data: any;
	errors: any[];
	success: boolean;

	constructor(
		statusCode: number,
		message: string = "Something went wrong",
		errors: any[] = [],
		stack: string = "",
	) {
		super(message);

		Object.setPrototypeOf(this, new.target.prototype); // restore prototype chain

		this.statusCode = statusCode;
		this.message = message;
		this.data = null;
		this.errors = errors;
		this.success = statusCode >= 400;

		if (stack) {
			this.stack = stack;
		} else {
			Error.captureStackTrace(this, this.constructor);
		}
	}
}

export { ApiError };
