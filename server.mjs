// Local preview server: `node server.mjs`, then open http://localhost:3000
// Serves /public and runs /api/generate the same way Vercel does.
// To use real AI locally, create a file named .env with: GEMINI_API_KEY=your-key
import http from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import handler from "./api/generate.js";

if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg" };
const PORT = process.env.PORT || 3000;

http.createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url.replace(/^\/+/, "/"), "http://x"); } catch { res.statusCode = 400; return res.end("Bad request"); }
  if (url.pathname === "/api/generate") {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const shim = {
      status(c) { res.statusCode = c; return shim; },
      json(o) { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(o)); },
    };
    req.body = raw ? JSON.parse(raw) : {};
    return handler(req, shim);
  }
  const path = normalize(join("public", url.pathname === "/" ? "index.html" : url.pathname));
  if (!path.startsWith("public")) { res.statusCode = 403; return res.end(); }
  try {
    const data = await readFile(path);
    res.setHeader("Content-Type", TYPES[extname(path)] || "application/octet-stream");
    res.end(data);
  } catch {
    res.statusCode = 404;
    try { res.setHeader("Content-Type", "text/html"); res.end(await readFile("public/404.html")); } catch { res.end("Not found"); }
  }
}).listen(PORT, () => console.log(`Monthful running at http://localhost:${PORT}  (AI: ${process.env.GEMINI_API_KEY ? "Gemini" : "demo mode"})`));
