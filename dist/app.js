import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import compression from "compression";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { toNodeHandler } from "better-auth/node";
import { connectDB, disconnectDB, validateEnv } from "./config";
import { env } from "./config/env";
import { getAuthForRoute } from "./config/auth";
import rootRouter from "./routes";
import webhookRouter from "./routes/webhooks";
import { errorHandler } from "./middleware/error.middleware";
const app = express();
// Security headers
app.use(helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    contentSecurityPolicy: false,
}));
// CORS - configured for frontend
app.use(cors({
    origin: env.FRONTEND_URL,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Cookie"],
}));
app.use(compression());
app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));
// IMPORTANT: Stripe webhook MUST receive the raw Buffer body BEFORE express.json()
app.use("/api/webhooks", express.raw({ type: "application/json" }), webhookRouter);
// Request parsing
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());
// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200,
    message: {
        success: false,
        message: "Too many requests, please try again later",
        data: null,
        error: "Too many requests",
    },
    standardHeaders: true,
    legacyHeaders: false,
});
app.use("/api", limiter);
// API routes
app.use("/api", rootRouter);
// Fallback Better Auth handler for native endpoints (e.g. /api/auth/get-session, /api/auth/token, /api/auth/jwks, social OAuth)
app.use("/api/auth", async (req, res) => {
    try {
        const auth = await getAuthForRoute();
        if (!auth) {
            res.status(500).json({
                success: false,
                message: "Auth service unavailable",
                data: null,
                error: "Auth service unavailable",
            });
            return;
        }
        const handler = toNodeHandler(auth);
        // Express has already stripped the /api/auth mount prefix from req.url;
        // better-call reconstructs the full path from baseUrl + req.url.
        await handler(req, res);
    }
    catch (error) {
        console.error("Auth handler error:", error);
        if (!res.headersSent) {
            res.status(500).json({
                success: false,
                message: "Auth service unavailable",
                data: null,
                error: "Auth service unavailable",
            });
        }
    }
});
// Root API status route
app.get("/", (_req, res) => {
    res.json({
        success: true,
        message: "Bechedaw.com API server is running",
        data: {
            health: "/api/health",
            environment: env.NODE_ENV,
        },
        error: null,
    });
});
// Health check
app.get("/health", (_req, res) => {
    res.json({
        success: true,
        status: "ok",
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: env.NODE_ENV,
    });
});
// 404 handler
app.use((_req, res) => {
    res.status(404).json({
        success: false,
        message: "Route not found",
        data: null,
        error: "Not found",
    });
});
// Global error handler
app.use(errorHandler);
export async function startServer() {
    validateEnv();
    await connectDB();
    const port = env.PORT;
    app.listen(port, () => {
        console.log(`Server running on http://localhost:${port}`);
        console.log(`Environment: ${env.NODE_ENV}`);
        console.log(`Database: ${env.MONGODB_DATABASE}`);
    });
}
export async function stopServer() {
    await disconnectDB();
    console.log("Server stopped");
}
export default app;
//# sourceMappingURL=app.js.map