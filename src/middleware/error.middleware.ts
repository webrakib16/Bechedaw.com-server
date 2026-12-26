import { Request, Response, NextFunction } from "express";
import { env } from "../config/env.js";

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error("Error handler:", err);

  const isDev = env.NODE_ENV === "development";
  res.status(500).json({
    success: false,
    message: isDev ? err.message : "Internal server error",
    data: null,
    error: "Internal server error",
  });
}
