import "dotenv/config";
import { createApp, getAllowedOrigins } from "./app";

const app = createApp();
const allowedOrigins = getAllowedOrigins();

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;
const HOST = "0.0.0.0";

const server = app.listen(PORT, HOST, () => {
  console.log(`🚀 AI Interviewer Backend running on http://${HOST}:${PORT}`);
  console.log(`🌐 CORS enabled for: ${allowedOrigins.join(", ")} and *.vercel.app`);
});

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
