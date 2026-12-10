import { readFileSync, writeFileSync } from "node:fs";

const TABS_FILE = new URL("./tabs.json", import.meta.url);
const MAX_BODY_BYTES = 131072;
const MAX_TABS = 50;
const MAX_URL_LEN = 2048;
const SAVE_MIN_INTERVAL_MS = 1000;
const WINDOW_MS = 60000;
const TOKEN_WINDOW_MAX = 40;
const IP_WINDOW_MAX = 120;
const STATE_MAX = 50000;

function send(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

export function createTabs(auth) {
  let store = {};
  try {
    const parsed = JSON.parse(readFileSync(TABS_FILE, "utf8"));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) store = parsed;
  } catch {
    /* no tabs file yet */
  }

  let writeTimer = null;
  const persist = () => {
    if (writeTimer) return;
    writeTimer = setTimeout(() => {
      writeTimer = null;
      try {
        writeFileSync(TABS_FILE, JSON.stringify(store));
      } catch (e) {
        console.error("tabs: failed to persist:", e.message);
      }
    }, 500);
    writeTimer.unref?.();
  };

  const tokenState = new Map();
  const ipState = new Map();

  const windowOk = (map, key, max, now) => {
    if (map.size > STATE_MAX) map.clear();
    let s = map.get(key);
    if (!s) {
      s = { times: [], last: 0 };
      map.set(key, s);
    }
    s.times = s.times.filter((t) => now - t < WINDOW_MS);
    if (s.times.length >= max) return null;
    return s;
  };

  setInterval(() => {
    const now = Date.now();
    for (const [k, s] of tokenState) if (!s.times.some((t) => now - t < WINDOW_MS)) tokenState.delete(k);
    for (const [k, s] of ipState) if (!s.times.some((t) => now - t < WINDOW_MS)) ipState.delete(k);
  }, WINDOW_MS).unref?.();

  const ipOf = (req) =>
    req.headers["x-real-client-ip"] ||
    req.headers["x-real-ip"] ||
    (req.socket && req.socket.remoteAddress) ||
    "?";

  async function handleHttp(req, res) {
    const { pathname } = new URL(req.url, "http://localhost");
    const isGet = pathname === "/account/tabs/get" || pathname === "/account/tabs/get/";
    const isSave = pathname === "/account/tabs/save" || pathname === "/account/tabs/save/";

    if (!isGet && !isSave) return false;

    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      send(res, 405, { ok: false, error: "Method not allowed" });
      return true;
    }

    const now = Date.now();
    const ip = String(ipOf(req));
    const ipSlot = windowOk(ipState, ip, IP_WINDOW_MAX, now);
    if (!ipSlot) {
      send(res, 429, { ok: false, error: "Too many requests." });
      return true;
    }
    ipSlot.times.push(now);

    let data;
    try {
      data = JSON.parse(await readBody(req));
    } catch {
      send(res, 400, { ok: false, error: "Bad request" });
      return true;
    }

    const token = String((data && data.token) ?? "");
    const username = auth.verifyToken(token);
    if (!username) {
      send(res, 401, { ok: false, error: "Session expired." });
      return true;
    }

    const key = username.toLowerCase();

    if (isGet) {
      const rec = store[key];
      send(res, 200, { ok: true, tabs: rec && Array.isArray(rec.tabs) ? rec.tabs : [] });
      return true;
    }

    const tokenSlot = windowOk(tokenState, token, TOKEN_WINDOW_MAX, now);
    if (!tokenSlot || now - tokenSlot.last < SAVE_MIN_INTERVAL_MS) {
      send(res, 429, { ok: false, error: "Saving too fast." });
      return true;
    }
    tokenSlot.times.push(now);
    tokenSlot.last = now;

    const tabs = (Array.isArray(data.tabs) ? data.tabs : [])
      .filter((u) => typeof u === "string" && u.length > 0 && u.length <= MAX_URL_LEN)
      .slice(0, MAX_TABS);

    store[key] = { username, tabs, updated: now };
    persist();
    send(res, 200, { ok: true, count: tabs.length });
    return true;
  }

  return { handleHttp };
}
