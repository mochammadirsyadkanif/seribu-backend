import "dotenv/config";
import express from "express";
import cors from "cors";
import { readFile } from "fs/promises";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

import articlesRouter   from "./routes/articles.js";
import chatRouter       from "./routes/chat.js";
import superadminRouter from "./routes/superadmin.js";
import { errorHandler } from "./middleware/errorHandler.js";
import pool             from "./db/pool.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const app  = express();
const PORT = process.env.PORT || 3000;

// ── CORS ──────────────────────────────────────────────────────────────────────
const allowedOrigins = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.split(",").map((s) => s.trim())
  : ["http://localhost:5173"];

app.use(cors({
  origin(origin, cb) {
    // Allow requests with no origin (curl, Postman, server-to-server)
    if (!origin) return cb(null, true);
    if (allowedOrigins.includes(origin)) return cb(null, true);
    cb(new Error(`CORS: origin ${origin} not allowed`));
  },
  methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
}));

app.use(express.json({ limit: "2mb" }));

// ── Health / root ─────────────────────────────────────────────────────────────
app.get("/", (_req, res) => {
  res.json({ message: "SeribuCerita API is running 🚀", env: process.env.NODE_ENV || "development" });
});

// /api/health — dipakai Railway health check & Postman smoke test
app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", db: "connected", ts: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ status: "error", db: "disconnected", error: err.message });
  }
});

// ── Routes ────────────────────────────────────────────────────────────────────
app.use("/api/articles",   articlesRouter);
app.use("/api/chat",       chatRouter);
app.use("/api/superadmin", superadminRouter);

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ success: false, message: "Endpoint tidak ditemukan" });
});

// ── Error handler ─────────────────────────────────────────────────────────────
app.use(errorHandler);

// ── Auto-migrate on start (Railway: run schema.sql if tables don't exist) ─────
async function migrate() {
  try {
    const result = await pool.query(
      "SELECT to_regclass('public.superadmins') AS exists"
    );
    if (!result.rows[0].exists) {
      console.log("🗄️  Running schema migration...");
      const schemaPath = join(__dirname, "../schema.sql");
      const sql = await readFile(schemaPath, "utf8");
      await pool.query(sql);
      console.log("✅ Schema migration complete");
    } else {
      console.log("✅ Schema already exists, skipping migration");
    }
  } catch (err) {
    console.error("❌ Migration error:", err.message);
    // Don't crash — DB might just not be ready yet on first deploy
  }
}

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, async () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
  await migrate();
});
