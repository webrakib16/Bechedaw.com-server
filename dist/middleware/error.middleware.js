import { env } from "../config/env";
export function errorHandler(err, _req, res, _next) {
    console.error("Error handler:", err);
    const isDev = env.NODE_ENV === "development";
    res.status(500).json({
        success: false,
        message: isDev ? err.message : "Internal server error",
        data: null,
        error: "Internal server error",
    });
}
//# sourceMappingURL=error.middleware.js.map