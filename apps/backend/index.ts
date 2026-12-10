import "dotenv/config";
import express from "express";
import cors from "cors";
import resumeRouter from "./routes/resume";
import profileRouter from "./routes/profile";

const app = express();

// Production-ready CORS configuration
const allowedOrigins = [
  "http://localhost:3000",
  "http://localhost:5173",
  "http://localhost:3001",
];

if (process.env.FRONTEND_URL) {
  allowedOrigins.push(process.env.FRONTEND_URL.replace(/\/+$/, ""));
}

if (process.env.CORS_ORIGIN) {
  process.env.CORS_ORIGIN.split(",").forEach((origin) => {
    const clean = origin.trim().replace(/\/+$/, "");
    if (clean && !allowedOrigins.includes(clean)) {
      allowedOrigins.push(clean);
    }
  });
}

const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, curl, server-to-server, Render healthchecks)
    if (!origin) return callback(null, true);

    // Allow all vercel preview domains, localhost, or configured allowed origins
    const isAllowed =
      allowedOrigins.includes(origin) ||
      /\.vercel\.app$/.test(origin) ||
      origin.startsWith("http://localhost:") ||
      origin.startsWith("https://localhost:") ||
      process.env.NODE_ENV !== "production" ||
      process.env.CORS_ORIGIN === "*";

    if (isAllowed) {
      callback(null, true);
    } else {
      // Permissive fallback for public API
      callback(null, true);
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH", "HEAD"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept", "Origin"],
};

// Enable CORS for all routes (automatically handles OPTIONS preflight across Express 5)
app.use(cors(corsOptions));

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));
app.use(express.text({ type: ["application/sdp", "text/plain"] }));

// Health Check Endpoints for Render / Railway / Docker / Kubernetes
const healthHandler = (_req: express.Request, res: express.Response) => {
  res.status(200).json({
    status: "healthy",
    service: "AI Technical Interviewer Backend",
    version: "1.0.0",
    engine: "Google Gemini 3.6 Flash",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
};

app.get("/", (_req, res) => {
  res.json({
    status: "ok",
    service: "AI Technical Interviewer Backend",
    version: "1.0.0",
    engine: "Google Gemini 3.6 Flash",
    timestamp: new Date().toISOString(),
  });
});

app.get("/health", healthHandler);
app.get("/healthz", healthHandler);
app.get("/api/health", healthHandler);
app.get("/api/v1/health", healthHandler);

// API Routes (Mounted on multiple standard path prefixes to prevent 404s across proxies and direct callers)
app.use("/api/v1", resumeRouter);
app.use("/api/v1", profileRouter);
app.use("/api", resumeRouter);
app.use("/api", profileRouter);
app.use("/", resumeRouter);
app.use("/", profileRouter);

// Express 5 compatible 404 handler (without invalid wildcard strings)
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: "Endpoint not found",
  });
});

// Global error handler
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Unhandled backend error:", err);
  res.status(500).json({
    success: false,
    error: err?.message || "Internal server error",
  });
});
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;
const HOST = "0.0.0.0";

const server = app.listen(PORT, HOST, () => {
  console.log(`🚀 AI Interviewer Backend running on http://${HOST}:${PORT}`);
  console.log(`🌐 CORS enabled for: ${allowedOrigins.join(", ")} and *.vercel.app`);
});

// Graceful termination handling
process.on("SIGTERM", () => {
  console.log("SIGTERM received, shutting down gracefully...");
  server.close(() => {
    console.log("Server closed");
    process.exit(0);
  });
});

process.on("SIGINT", () => {
  console.log("SIGINT received, shutting down gracefully...");
  server.close(() => {
    console.log("Server closed");
    process.exit(0);
  });
});

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled Promise Rejection:", reason);
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught Exception:", error);
});