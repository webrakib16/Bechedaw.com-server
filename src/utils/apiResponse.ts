import type { Response } from "express";

export function successResponse<T>(
  res: Response,
  data: T,
  message = "Success",
  statusCode = 200
): void {
  res.status(statusCode).json({
    success: true,
    message,
    data,
    error: null,
  });
}

export function errorResponse(
  res: Response,
  error: string,
  statusCode = 400,
  details?: unknown
): void {
  res.status(statusCode).json({
    success: false,
    message: error,
    data: null,
    error,
    ...(details !== undefined ? { details } : {}),
  });
}

export function notFoundResponse(res: Response, message = "Not found"): void {
  errorResponse(res, message, 404);
}
