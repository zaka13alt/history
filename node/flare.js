import { request as httpRequest } from "node:http";

const FS_URL = process.env.FLARESOLVERR_URL || "http://127.0.0.1:8191/v1";
const FS_PROXY = process.env.FLARE_PROXY || "";
const MAX_TIMEOUT = Number(process.env.FLARE_MAXTIMEOUT || 60000);

function flareEnabled() {
  return /^(1|true|yes|on)$/i.test(String(process.env.FLARE || ""));
}

function fsSolve(targetUrl) {
  return new Promise((resolve, reject) => {
    const payload = {
      cmd: "request.get",
      url: targetUrl,
      maxTimeout: MAX_TIMEOUT,
    };
    if (FS_PROXY) payload.proxy = { url: FS_PROXY };
    const body = JSON.stringify(payload);
    const u = new URL(FS_URL);
    const r = httpRequest(
      {
        hostname: u.hostname,
        port: u.port || 80,
        path: u.pathname + u.search,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
        },
      },
      (resp) => {
        const chunks = [];
        resp.on("data", (c) => chunks.push(c));
        resp.on("end", () => {
          try {
            resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
          } catch (e) {
            reject(e);
          }
        });
      }
    );
    r.on("error", reject);
    r.setTimeout(MAX_TIMEOUT + 15000, () => r.destroy(new Error("flaresolverr request timed out")));
    r.end(body);
  });
}

function codecDecode(s) {
  const k = [122, 107, 51, 57, 49, 51, 120, 111, 114];
  const n = s.length >> 1;
  const b = Buffer.alloc(n);
  for (let i = 0; i < n; i++) b[i] = parseInt(s.substr(i * 2, 2), 16) ^ k[i % k.length];
  return b.toString("utf8");
}

function normalizeTarget(raw) {
  let t = String(raw || "");
  if (/^[0-9a-f]+$/i.test(t) && t.length % 2 === 0) {
    try {
      const dec = codecDecode(t);
      if (/^https?:\/\//i.test(dec)) return new URL(dec).href;
    } catch {}
  }
  try {
    t = decodeURIComponent(t);
  } catch {}
  t = t.replace(/^\/+/, "");
  if (!/^https?:\/\//i.test(t)) t = "https://" + t;
  return new URL(t).href;
}

export function createFlare() {
  return {
    async handleHttp(req, res) {
      if (!flareEnabled()) return false;
      let url;
      try {
        url = new URL(req.url, "http://local");
      } catch {
        return false;
      }
      if (url.pathname !== "/flare" && !url.pathname.startsWith("/flare/")) return false;

      const cors = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "*",
        "Access-Control-Max-Age": "86400",
        "Cache-Control": "no-store",
      };
      if (req.method === "OPTIONS") {
        res.writeHead(204, cors);
        res.end();
        return true;
      }
      if (req.method !== "GET") {
        res.writeHead(405, { ...cors, "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "method not allowed" }));
        return true;
      }

      let target;
      try {
        let raw = url.pathname.slice("/flare/".length);
        if (url.search) raw += url.search;
        target = normalizeTarget(raw);
      } catch {
        res.writeHead(400, { ...cors, "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "invalid target url" }));
        return true;
      }

      try {
        const data = await fsSolve(target);
        const sol = data.solution || {};
        const out = {
          ok: data.status === "ok",
          status: sol.status || null,
          url: sol.url || target,
          userAgent: sol.userAgent || null,
          cookies: (sol.cookies || []).map((c) => ({
            name: c.name,
            value: c.value,
            domain: c.domain,
            path: c.path || "/",
            secure: !!c.secure,
            httpOnly: !!c.httpOnly,
            expires: typeof c.expiry === "number" ? c.expiry : c.expires,
          })),
          message: data.message || "",
        };
        res.writeHead(out.ok ? 200 : 502, { ...cors, "Content-Type": "application/json" });
        res.end(JSON.stringify(out));
      } catch (e) {
        res.writeHead(502, { ...cors, "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: String((e && e.message) || e) }));
      }
      return true;
    },
  };
}
