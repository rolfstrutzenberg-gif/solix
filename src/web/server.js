import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { db } from "../db/db.js";
import { log } from "../log.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PUBLIC_DIR = path.resolve(__dirname, "../../web/public");

function json(res, statusCode, body) {
  res.writeHead(statusCode, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

function getContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case ".html":
      return "text/html; charset=utf-8";
    case ".css":
      return "text/css; charset=utf-8";
    case ".js":
      return "text/javascript; charset=utf-8";
    case ".svg":
      return "image/svg+xml";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".ico":
      return "image/x-icon";
    case ".json":
      return "application/json; charset=utf-8";
    default:
      return "application/octet-stream";
  }
}

function isAuthorized(req) {
  const required = process.env.WEB_ADMIN_TOKEN;
  if (!required) return true;
  const auth = req.headers.authorization || "";
  return auth === `Bearer ${required}`;
}

function parseLimit(value, fallback, max) {
  const n = Number.parseInt(String(value || ""), 10);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(n, max);
}

function getBotHealth(client) {
  return {
    ok: true,
    now: Date.now(),
    uptimeSec: Math.floor(process.uptime()),
    botUser: client.user?.tag || null,
    guilds: client.guilds?.cache?.size ?? null,
    pingMs: client.ws?.ping ?? null
  };
}

function listReminders({ delivered, limit }) {
  const where = [];
  if (delivered === "true") where.push("delivered_at IS NOT NULL");
  if (delivered === "false") where.push("delivered_at IS NULL");

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const orderSql = delivered === "true" ? "ORDER BY delivered_at DESC" : "ORDER BY remind_at ASC";

  return db
    .prepare(
      `
      SELECT
        id, user_id, guild_id, channel_id,
        remind_at, message, created_at,
        delivered_at, fail_reason
      FROM reminders
      ${whereSql}
      ${orderSql}
      LIMIT ?
    `
    )
    .all(limit);
}

async function serveStatic(req, res) {
  const url = new URL(req.url || "/", "http://localhost");
  let pathname = url.pathname || "/";

  if (pathname === "/") pathname = "/index.html";

  // Keep requests inside PUBLIC_DIR.
  const rel = pathname.replace(/^\/+/, "");
  const filePath = path.resolve(PUBLIC_DIR, rel);
  const relative = path.relative(PUBLIC_DIR, filePath);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  try {
    const data = await fs.readFile(filePath);
    res.writeHead(200, {
      "content-type": getContentType(filePath),
      "cache-control": "no-store"
    });
    res.end(data);
  } catch {
    // SPA-ish fallback: unknown paths -> index.html
    try {
      const data = await fs.readFile(path.join(PUBLIC_DIR, "index.html"));
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end("Not found");
    }
  }
}

async function handleApi(req, res, client) {
  const url = new URL(req.url || "/", "http://localhost");
  const pathname = url.pathname || "";

  if (pathname === "/api/health") {
    json(res, 200, getBotHealth(client));
    return;
  }

  if (!isAuthorized(req)) {
    json(res, 401, { ok: false, error: "unauthorized" });
    return;
  }

  if (pathname === "/api/reminders") {
    const delivered = url.searchParams.get("delivered"); // "true" | "false" | null
    const limit = parseLimit(url.searchParams.get("limit"), 25, 200);
    const reminders = listReminders({ delivered, limit });
    json(res, 200, { ok: true, reminders });
    return;
  }

  if (pathname === "/api/stats") {
    const total = db.prepare("SELECT COUNT(*) AS n FROM reminders").get().n;
    const pending = db
      .prepare("SELECT COUNT(*) AS n FROM reminders WHERE delivered_at IS NULL")
      .get().n;
    json(res, 200, { ok: true, reminders: { total, pending } });
    return;
  }

  json(res, 404, { ok: false, error: "not_found" });
}

export function startWebServer(client) {
  const enabled = String(process.env.WEB_ENABLED || "").toLowerCase();
  if (!["1", "true", "yes", "on"].includes(enabled)) return null;

  const port = Number.parseInt(process.env.WEB_PORT || "3000", 10);
  if (!Number.isFinite(port) || port <= 0) throw new Error("WEB_PORT must be a positive integer");

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || "/", "http://localhost");
      if (url.pathname.startsWith("/api/")) {
        await handleApi(req, res, client);
        return;
      }
      await serveStatic(req, res);
    } catch (err) {
      log.warn({ err }, "Web request failed");
      res.writeHead(500);
      res.end("Internal Server Error");
    }
  });

  server.listen(port, () => {
    log.info({ port, publicDir: PUBLIC_DIR }, "Web server listening");
  });

  return server;
}
