import express from "express";
import cors from "cors";
import resumeRouter from "./routes/resume";
import profileRouter from "./routes/profile";
import roastRouter from "./routes/roast";
import { createRateLimiter } from "./middleware/rateLimit";

export function getAllowedOrigins(): string[] {
  const allowedOrigins = [
    "http://localhost:3000",
    "http://localhost:5173",
    "http://localhost:3001",
  ];

  if (process.env.FRONTEND_URL) {
    const clean = process.env.FRONTEND_URL.trim().replace(/\/+$/, "");
    if (clean && !allowedOrigins.includes(clean)) {
      allowedOrigins.push(clean);
    }
  }

  if (process.env.CORS_ORIGIN && process.env.CORS_ORIGIN !== "*") {
    process.env.CORS_ORIGIN.split(",").forEach((origin) => {
      const clean = origin.trim().replace(/\/+$/, "");
      if (clean && !allowedOrigins.includes(clean)) {
        allowedOrigins.push(clean);
      }
    });
  }

  return allowedOrigins;
}

export function isOriginAllowed(origin: string | undefined, allowedOrigins: string[]): boolean {
  if (!origin) return true;
  if (process.env.NODE_ENV !== "production" || process.env.CORS_ORIGIN === "*") {
    return true;
  }

  const normalizedOrigin = origin.replace(/\/+$/, "");
  return (
    allowedOrigins.includes(normalizedOrigin) ||
    /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalizedOrigin) ||
    normalizedOrigin.startsWith("http://localhost:") ||
    normalizedOrigin.startsWith("https://localhost:")
  );
}

export function createApp() {
  const app = express();
  const allowedOrigins = getAllowedOrigins();

  app.disable("x-powered-by");

  // Basic security headers
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });

  const corsOptions: cors.CorsOptions = {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin, allowedOrigins)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH", "HEAD"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept", "Origin"],
  };

  app.use(cors(corsOptions));
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true, limit: "2mb" }));
  app.use(express.text({ type: ["application/sdp", "text/plain"], limit: "1mb" }));

  // Lightweight HTTP request logging (suppressed in unit/integration tests)
  if (process.env.NODE_ENV !== "test") {
    app.use((req, res, next) => {
      const start = Date.now();
      res.on("finish", () => {
        if (req.path.startsWith("/health")) return;
        const duration = Date.now() - start;
        console.info(`[HTTP] ${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`);
      });
      next();
    });
  }

  const globalApiLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 120,
    keyPrefix: "global-api",
  });

  // Health Check Endpoints for Render / Railway / Docker / Kubernetes
  const healthHandler = (_req: express.Request, res: express.Response) => {
    res.status(200).json({
      status: "healthy",
      service: "AI Technical Interviewer Backend",
      version: "1.0.0",
      engine: "Google Gemini 2.5 Flash",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  };

  app.get("/", (_req, res) => {
    res.json({
      status: "ok",
      service: "AI Technical Interviewer Backend",
      version: "1.0.0",
      engine: "Google Gemini 2.5 Flash",
      timestamp: new Date().toISOString(),
    });
  });

  app.get("/health", healthHandler);
  app.get("/healthz", healthHandler);
  app.get("/api/health", healthHandler);
  app.get("/api/v1/health", healthHandler);

  // API Routes (Mounted on standard prefixes for proxy compatibility)
  app.use("/api/v1", globalApiLimiter, resumeRouter, profileRouter, roastRouter);
  app.use("/api", globalApiLimiter, resumeRouter, profileRouter, roastRouter);
  app.use("/", globalApiLimiter, resumeRouter, profileRouter, roastRouter);

  // Express 5 compatible 404 handler
  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: "Endpoint not found",
    });
  });

  // Global error handler
  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error("Unhandled backend error:", err);
    const status = typeof err?.status === "number" ? err.status : 500;
    const message =
      process.env.NODE_ENV === "production" && status >= 500
        ? "Internal server error"
        : err?.message || "Internal server error";

    res.status(status).json({
      success: false,
      error: message,
    });
  });

  return app;
}
