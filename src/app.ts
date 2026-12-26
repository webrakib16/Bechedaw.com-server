import express, { Application, NextFunction, Request, RequestHandler, Response } from "express";
import cors from "cors";
import helmetPkg from "helmet";
import morgan from "morgan";
import compression from "compression";
import cookieParser from "cookie-parser";
import rateLimitPkg from "express-rate-limit";
import { toNodeHandler } from "better-auth/node";
import { connectDB, disconnectDB, validateEnv } from "./config/index.js";
import { env } from "./config/env.js";
import { getAuthForRoute } from "./config/auth.js";
import rootRouter from "./routes/index.js";
import webhookRouter from "./routes/webhooks.js";
import { errorHandler } from "./middleware/error.middleware.js";

// Handle ESM/CJS default-export interop safely across TypeScript 5.9 NodeNext & Vercel
const helmet = (
  typeof helmetPkg === "function"
    ? helmetPkg
    : (helmetPkg as unknown as { default: (...args: unknown[]) => RequestHandler }).default
) as unknown as (options?: Record<string, unknown>) => RequestHandler;

const rateLimit = (
  typeof rateLimitPkg === "function"
    ? rateLimitPkg
    : (rateLimitPkg as unknown as { default: (...args: unknown[]) => RequestHandler }).default
) as unknown as (options?: Record<string, unknown>) => RequestHandler;

const app: Application = express();

// Trust Vercel / reverse-proxy headers (required for express-rate-limit & secure cookies)
app.set("trust proxy", 1);

// Security headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    contentSecurityPolicy: false,
  })
);

// CORS - configured for frontend
app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Cookie"],
  })
);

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

// Ensure MongoDB is connected on serverless platforms (e.g. Vercel) where startServer() is not invoked
app.use("/api", async (req: Request, res: Response, next: NextFunction) => {
  if (req.path === "/health") {
    next();
    return;
  }
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error("Database connection error:", error);
    res.status(503).json({
      success: false,
      message: "Database unavailable",
      data: null,
      error: "Database connection failed",
    });
  }
});

// API routes
app.use("/api", rootRouter);

// Fallback Better Auth handler for native endpoints (e.g. /api/auth/get-session, /api/auth/token, /api/auth/jwks, social OAuth)
app.use("/api/auth", async (req: Request, res: Response) => {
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
  } catch (error) {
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
app.get("/", (_req: Request, res: Response) => {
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
app.get("/health", (_req: Request, res: Response) => {
  res.json({
    success: true,
    status: "ok",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: env.NODE_ENV,
  });
});

// 404 handler
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
    data: null,
    error: "Not found",
  });
});

// Global error handler
app.use(errorHandler);

export async function startServer(): Promise<void> {
  validateEnv();
  await connectDB();

  const port = env.PORT;
  app.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
    console.log(`Environment: ${env.NODE_ENV}`);
    console.log(`Database: ${env.MONGODB_DATABASE}`);
  });
}

export async function stopServer(): Promise<void> {
  await disconnectDB();
  console.log("Server stopped");
}

export default app;
