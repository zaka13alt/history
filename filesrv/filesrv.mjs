import Fastify from "fastify";
import fstatic from "@fastify/static";
import { existsSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function resolveRoot() {
  if (process.env.WEBROOT) return process.env.WEBROOT;
  for (const c of [
    "/usr/share/caddy",
    path.join(__dirname, "..", "public"),
    path.join(process.cwd(), "public"),
    process.cwd(),
  ]) {
    if (existsSync(c)) return c;
  }
  return process.cwd();
}

const ROOT = resolveRoot();
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || "127.0.0.1";
const RBXCDN = "https://setup.rbxcdn.com";
const WEBCLIENT = "/webclient/version-1ef59424f70d4932-RobloxWebClient";

const app = Fastify({ logger: false, trustProxy: true });

const bloxIso = (p) => p.startsWith("/blox/") && p !== "/blox/standalone.html";
const isPage = (p) =>
  p === "/" || p.endsWith(".html") || p.endsWith(".xml") || p.endsWith(".svg") || p.endsWith(".js");
const BLOCKED = [/^\/\.git(\/|$)/, /^\/node(\/|$)/, /^\/node_modules(\/|$)/, /^\/filesrv(\/|$)/, /^\/Caddyfile$/, /^\/Dockerfile$/];

app.addHook("onRequest", async (req, reply) => {
  const p = req.url.split("?")[0];
  if (BLOCKED.some((re) => re.test(p))) {
    reply.code(404).type("text/plain").send("Not found");
  }
});

app.addHook("onSend", async (req, reply, payload) => {
  const p = req.url.split("?")[0];
  if (bloxIso(p)) {
    reply.header("cross-origin-opener-policy", "same-origin");
    reply.header("cross-origin-embedder-policy", "require-corp");
    reply.header("cross-origin-resource-policy", "same-origin");
    reply.header("x-content-type-options", "nosniff");
    reply.header("referrer-policy", "strict-origin-when-cross-origin");
    reply.header("cache-control", "no-cache");
  } else if (isPage(p)) {
    reply.header("cache-control", "no-cache");
  }
  return payload;
});

for (const f of ["/404.html", "/ash-404.html"]) {
  app.get(f, async (req, reply) => {
    let body = "404";
    try {
      body = await readFile(path.join(ROOT, f.slice(1)), "utf8");
    } catch {}
    return reply.code(404).type("text/html").send(body);
  });
}

app.get("/blox/engine/*", async (req, reply) => {
  const rel = req.params["*"];
  const local = path.join(ROOT, "blox", "engine", rel);
  try {
    await stat(local);
    return reply.sendFile(path.posix.join("blox/engine", rel));
  } catch {
    let r;
    try {
      r = await fetch(RBXCDN + WEBCLIENT + "/" + rel);
    } catch {
      return reply.code(502).type("text/plain").send("engine cdn fetch failed");
    }
    reply.code(r.status);
    for (const h of ["content-type", "content-encoding", "etag", "last-modified"]) {
      const v = r.headers.get(h);
      if (v) reply.header(h, v);
    }
    return reply.send(Buffer.from(await r.arrayBuffer()));
  }
});

await app.register(fstatic, {
  root: ROOT,
  index: ["index.html"],
  preCompressed: true,
  cacheControl: false,
  etag: true,
  lastModified: true,
  serveDotFiles: false,
  wildcard: true,
});

let notFoundBody = "404";
try {
  notFoundBody = await readFile(path.join(ROOT, "404.html"), "utf8");
} catch {}
app.setNotFoundHandler((req, reply) => {
  reply.code(404).type("text/html").send(notFoundBody);
});

await app.listen({ port: PORT, host: HOST });
console.error(`filesrv on ${HOST}:${PORT} root=${ROOT}`);
