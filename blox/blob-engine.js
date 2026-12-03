const CTX = (() => { try { return JSON.parse(self.name || "{}"); } catch (e) { return {}; } })();
const ORIGIN = CTX.origin || location.origin;
const HOST = (() => { try { return new URL(ORIGIN).host; } catch (e) { return location.host; } })();
const PARAMS = new URLSearchParams(CTX.search || "");
const ROOT = new URL("./", import.meta.url);
const ENGINE_BASE_URL = new URL("engine", ROOT).href;

const HAS_JSPI = typeof WebAssembly !== "undefined" && typeof WebAssembly.Suspending === "function";
const ENGINE_BASE = HAS_JSPI ? ENGINE_BASE_URL : new URL("engine-asyncify", ROOT).href;
const WISP_KEY = "blox.wisp";
const JAR_KEY = "blox.cookies";
const MANUAL_KEY = "blox.manual";
const JOIN_SERVER = (() => {
  const placeId = PARAMS.get("placeId");
  const serverId = PARAMS.get("gameInstanceId");
  return placeId && serverId && /^[A-Za-z0-9-]{1,64}$/.test(serverId) ? { placeId, serverId } : null;
})();
const SESSION = ".ROBLOSECURITY";
const SESSION_PREFIX = "_|WARNING:-DO-NOT-SHARE-THIS.";
const SESSION_CHECK = "https://users.roblox.com/v1/users/authenticated";
const ROBLOX_HOST = /(^|\.)(roblox\.com|rbxcdn\.com|robloxlabs\.com)$/i;
const FLAGS_URL = /^https:\/\/clientsettingscdn\.roblox\.com\/v2\/settings\/application\/WebClientApp(?:\/bucket\/[^?#]*)?(?:[?#]|$)/;
const DROP_REQUEST = new Set(["cookie", "content-length", "host", "origin", "referer", "connection"]);
const DROP_RESPONSE = new Set([
  "content-encoding", "content-length", "transfer-encoding", "connection", "keep-alive", "set-cookie",
  "access-control-allow-origin", "access-control-allow-credentials", "access-control-allow-headers",
  "access-control-allow-methods", "access-control-expose-headers", "cross-origin-opener-policy",
  "cross-origin-embedder-policy", "cross-origin-resource-policy", "strict-transport-security",
]);

const status = document.getElementById("status");
const say = (text) => { if (status) status.textContent = text; };

function wispUrl() {
  const given = PARAMS.get("wisp");
  if (given !== null && /^wss?:\/\//i.test(given)) localStorage.setItem(WISP_KEY, given);
  const stored = localStorage.getItem(WISP_KEY);
  if (stored && /^wss?:\/\//i.test(stored)) return stored;
  return `${ORIGIN.startsWith("https") ? "wss" : "ws"}://${HOST}/api/`;
}
const WISP = wispUrl();
const REQUEST_TIMEOUT_MS = 30_000;

const transport = (async () => {
  const { default: EpoxyTransport } = await import(new URL("e.mjs", ROOT).href);
  const epoxy = new EpoxyTransport({ wisp: WISP });
  await epoxy.init();
  return epoxy;
})();

function readJar() {
  try {
    const jar = JSON.parse(localStorage.getItem(JAR_KEY) || "[]");
    return Array.isArray(jar) ? jar.filter((c) => !c.expires || c.expires > Date.now()) : [];
  } catch { return []; }
}
function writeJar(jar) { localStorage.setItem(JAR_KEY, JSON.stringify(jar)); }
function domainMatches(host, cookie) { return host === cookie.domain || (!cookie.hostOnly && host.endsWith(`.${cookie.domain}`)); }
function pathMatches(path, cookiePath) { return path === cookiePath || path.startsWith(cookiePath.endsWith("/") ? cookiePath : `${cookiePath}/`); }
function cookieHeader(url) {
  return readJar().filter((c) => domainMatches(url.hostname, c) && pathMatches(url.pathname, c.path)).map((c) => `${c.name}=${c.value}`).join("; ");
}
function putCookie(jar, cookie) {
  const kept = jar.filter((c) => !(c.name === cookie.name && c.domain === cookie.domain && c.path === cookie.path));
  if (!cookie.expires || cookie.expires > Date.now()) kept.push(cookie);
  return kept;
}
function parseSetCookie(url, line) {
  const [pair, ...attributes] = line.split(";");
  const eq = pair.indexOf("=");
  if (eq <= 0) return null;
  const cookie = { name: pair.slice(0, eq).trim(), value: pair.slice(eq + 1).trim(), domain: url.hostname, hostOnly: true, path: "/", expires: 0 };
  let maxAge = null;
  for (const attribute of attributes) {
    const at = attribute.indexOf("=");
    const key = (at < 0 ? attribute : attribute.slice(0, at)).trim().toLowerCase();
    const value = at < 0 ? "" : attribute.slice(at + 1).trim();
    if (key === "domain" && value) {
      const domain = value.replace(/^\./, "").toLowerCase();
      if (url.hostname !== domain && !url.hostname.endsWith(`.${domain}`)) return null;
      cookie.domain = domain; cookie.hostOnly = false;
    } else if (key === "path" && value.startsWith("/")) { cookie.path = value; }
    else if (key === "expires") { const time = Date.parse(value); if (Number.isFinite(time)) cookie.expires = time; }
    else if (key === "max-age" && /^-?\d+$/.test(value)) { maxAge = Number(value); }
  }
  if (maxAge !== null) cookie.expires = maxAge <= 0 ? 1 : Date.now() + maxAge * 1000;
  return cookie;
}
function storeSession(value, manual) {
  let jar = readJar().filter((c) => c.name !== SESSION);
  jar = putCookie(jar, { name: SESSION, value, domain: "roblox.com", hostOnly: false, path: "/", expires: 0 });
  writeJar(jar);
  localStorage.setItem(MANUAL_KEY, manual ? "1" : "0");
}
function forgetSession() { writeJar(readJar().filter((c) => c.name !== SESSION)); }
const savedSession = () => readJar().find((c) => c.name === SESSION)?.value ?? null;

function nativeUserAgent(value) { return value.replace(/Roblox\/Web\s+\w+\s+Desktop/, "Roblox/WinInet").replace(/\s*Browser\/\S+/, ""); }
function qdmuxFqdn(joinScript) {
  const udmux = joinScript.UdmuxEndpoints?.[0];
  const netStackToken = String(joinScript.NetStackTokenValue || "");
  if (!udmux || !netStackToken || !joinScript.MachineAddress || !joinScript.NetStackPort) return null;
  let token = netStackToken.toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(token)) {
    try { token = [...atob(netStackToken)].map((c) => c.charCodeAt(0).toString(16).padStart(2, "0")).join(""); } catch { return null; }
  }
  if (token.length !== 32) return null;
  const rccIpStr = joinScript.ServerConnections?.[0]?.Address || joinScript.MachineAddress;
  const udmuxIp = String(udmux.Address).split(".").map(Number);
  const rccIp = String(rccIpStr || "").split(".").map(Number);
  const octets = (list) => list.length === 4 && list.every((n) => Number.isInteger(n) && n >= 0 && n <= 255);
  if (!octets(udmuxIp) || !octets(rccIp)) return null;
  const hex = (list) => list.map((n) => n.toString(16).padStart(2, "0")).join("");
  const port = Number(joinScript.NetStackPort).toString(16).padStart(4, "0");
  return `${token}-${hex(rccIp)}-${port}.${hex(udmuxIp)}.qdmux.roblox.com`;
}
function withGameFqdn(body) {
  try {
    const json = JSON.parse(new TextDecoder().decode(body));
    if (!json?.joinScript || json.joinScript.gameFqdn) return body;
    const fqdn = qdmuxFqdn(json.joinScript);
    if (!fqdn) return body;
    json.joinScript.gameFqdn = fqdn;
    return new TextEncoder().encode(JSON.stringify(json)).buffer;
  } catch { return body; }
}
function joinNamedServer(target, body) {
  if (!JOIN_SERVER || target.pathname !== "/v1/join-game" || !body) return body;
  try {
    const request = JSON.parse(new TextDecoder().decode(body));
    if (String(request.placeId) !== JOIN_SERVER.placeId || request.isTeleport) return body;
    target.pathname = "/v1/join-game-instance";
    return new TextEncoder().encode(JSON.stringify({ ...request, gameId: JOIN_SERVER.serverId })).buffer;
  } catch { return body; }
}

async function upstream({ url, method, headers, body }) {
  const target = new URL(url);
  const out = new Map();
  for (const [name, value] of headers) {
    const key = name.toLowerCase();
    if (!DROP_REQUEST.has(key) && !key.startsWith("sec-")) out.set(key, value);
  }
  const roblox = ROBLOX_HOST.test(target.hostname);
  const gameJoin = roblox && target.hostname === "gamejoin.roblox.com" && method === "POST";
  out.set("origin", roblox ? "https://www.roblox.com" : target.origin);
  out.set("referer", roblox ? "https://www.roblox.com/" : `${target.origin}/`);
  if (gameJoin) { out.set("rbx-user-agent", "Roblox/Darwin"); body = joinNamedServer(target, body); }
  else if (roblox && out.has("rbx-user-agent")) { out.set("rbx-user-agent", nativeUserAgent(out.get("rbx-user-agent"))); }
  const cookies = cookieHeader(target);
  if (cookies) out.set("cookie", cookies);

  const epoxy = await transport;
  let timer;
  const response = await Promise.race([
    epoxy.request(target, method, (method !== "GET" && method !== "HEAD") && body && body.byteLength ? (body instanceof Uint8Array ? body : new Uint8Array(body.buffer || body, body.byteOffset || 0, body.byteLength)) : null, [...out], undefined),
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`no answer from ${target.hostname} through the Wisp server ${WISP} in ${REQUEST_TIMEOUT_MS / 1000}s`)), REQUEST_TIMEOUT_MS); }),
  ]).finally(() => clearTimeout(timer));
  let data = await new Response(response.body).arrayBuffer();

  let jar = null;
  const kept = [];
  for (const [name, value] of response.headers) {
    const key = name.toLowerCase();
    if (key === "set-cookie") { const cookie = parseSetCookie(target, value); if (cookie) jar = putCookie(jar ?? readJar(), cookie); }
    else if (key === "location") { kept.push([key, new URL(value, target).href]); }
    else if (!DROP_RESPONSE.has(key)) { kept.push([key, value]); }
  }
  if (jar) writeJar(jar);
  if (gameJoin && response.status === 200) data = withGameFqdn(data);
  return { status: response.status, statusText: response.statusText, headers: kept, body: data };
}

const NativeFetch = self.fetch.bind(self);
function isCross(url) { try { return /^https?:/.test(url) && new URL(url, ORIGIN).origin !== ORIGIN; } catch (e) { return false; } }
function forceWebGL(text) {
  try {
    const d = JSON.parse(text); const s = d.applicationSettings || d;
    s.FFlagWasmPreferWebGPU = "False";
    return JSON.stringify(d);
  } catch (e) { return text; }
}
async function proxyFetch(url, init) {
  if (FLAGS_URL.test(url)) {
    let text = null;
    try {
      const live = await upstream({ url, method: "GET", headers: [], body: null });
      if (live.status === 200 && live.body && live.body.byteLength > 4096) {
        const t = new TextDecoder().decode(live.body);
        if (t.includes('"applicationSettings"')) text = t;
      }
    } catch (e) {}
    if (text == null) { const r = await NativeFetch(new URL("engine/PinnedFlags.json", ROOT).href); text = await r.text(); }
    return new Response(forceWebGL(text), { status: 200, headers: { "content-type": "application/json" } });
  }
  init = init || {};
  const method = (init.method || "GET").toUpperCase();
  const headers = [];
  try { new Headers(init.headers || {}).forEach((v, k) => headers.push([k, v])); } catch (e) {}
  let body = null;
  if (init.body != null) { try { body = await new Response(init.body).arrayBuffer(); } catch (e) {} }
  const res = await upstream({ url, method, headers, body });
  const h = new Headers();
  for (const [k, v] of res.headers) { try { h.append(k, v); } catch (e) {} }
  return new Response(res.body, { status: res.status === 204 || res.status === 304 ? res.status : (res.status || 200), statusText: res.statusText || "", headers: h });
}
self.fetch = function (input, init) {
  try {
    const url = (typeof input === "string") ? input : (input && input.url);
    if (url && isCross(url)) {
      const merged = (input instanceof Request)
        ? { method: input.method, headers: input.headers, body: (input.method !== "GET" && input.method !== "HEAD") ? input.clone().arrayBuffer() : null, ...(init || {}) }
        : (init || {});
      return proxyFetch(url, merged);
    }
  } catch (e) {}
  return NativeFetch(input, init);
};

const NativeXHR = self.XMLHttpRequest;
self.XMLHttpRequest = function () {
  const xhr = new NativeXHR();
  let proxied = null;
  const open = xhr.open;
  xhr.open = function (method, url, ...rest) {
    if (isCross(url)) { proxied = { method: String(method || "GET").toUpperCase(), url: String(url), headers: [], async: rest.length === 0 || rest[0] !== false }; return; }
    return open.call(xhr, method, url, ...rest);
  };
  const setHeader = xhr.setRequestHeader;
  xhr.setRequestHeader = function (k, v) { if (proxied) { proxied.headers.push([k, v]); return; } return setHeader.call(xhr, k, v); };
  const send = xhr.send;
  xhr.send = function (body) {
    if (!proxied) return send.call(xhr, body);
    const self2 = xhr;
    (async () => {
      let b = null;
      if (body != null) { try { b = await new Response(body).arrayBuffer(); } catch (e) {} }
      try {
        const res = await upstream({ url: proxied.url, method: proxied.method, headers: proxied.headers, body: b });
        const buf = res.body;
        Object.defineProperty(self2, "status", { configurable: true, get: () => res.status });
        Object.defineProperty(self2, "statusText", { configurable: true, get: () => res.statusText || "" });
        Object.defineProperty(self2, "responseURL", { configurable: true, get: () => proxied.url });
        Object.defineProperty(self2, "readyState", { configurable: true, get: () => 4 });
        const rt = self2.responseType;
        let response;
        if (rt === "arraybuffer") response = buf;
        else if (rt === "blob") response = new Blob([buf]);
        else if (rt === "json") { try { response = JSON.parse(new TextDecoder().decode(buf)); } catch (e) { response = null; } }
        else response = new TextDecoder().decode(buf);
        Object.defineProperty(self2, "response", { configurable: true, get: () => response });
        if (rt === "" || rt === "text") Object.defineProperty(self2, "responseText", { configurable: true, get: () => (typeof response === "string" ? response : "") });
        const hdr = res.headers.map(([k, v]) => `${k}: ${v}`).join("\r\n") + "\r\n";
        self2.getAllResponseHeaders = () => hdr;
        self2.getResponseHeader = (n) => { const f = res.headers.find(([k]) => k.toLowerCase() === String(n).toLowerCase()); return f ? f[1] : null; };
        const fire = (t) => { try { self2.dispatchEvent(new ProgressEvent(t)); } catch (e) { try { if (self2["on" + t]) self2["on" + t](new ProgressEvent(t)); } catch (x) {} } };
        fire("readystatechange"); fire("load"); fire("loadend");
      } catch (e) {
        try { self2.dispatchEvent(new ProgressEvent("error")); } catch (x) {}
      }
    })();
  };
  return xhr;
};
self.XMLHttpRequest.prototype = NativeXHR.prototype;

async function sessionAccepted() { const result = await upstream({ url: SESSION_CHECK, method: "GET", headers: [], body: null }); return result.status === 200; }
function zakaSession() {
  return new Promise((resolve) => {
    const open = indexedDB.open("__K5qkWTpA_controller");
    open.onupgradeneeded = () => open.transaction.abort();
    open.onerror = () => resolve(null);
    open.onsuccess = () => {
      const db = open.result;
      const finish = (value) => { db.close(); resolve(value); };
      try { const get = db.transaction("state", "readonly").objectStore("state").get("cookies"); get.onsuccess = () => finish(sessionFromDump(get.result?.cookies)); get.onerror = () => finish(null); }
      catch { finish(null); }
    };
  });
}
function sessionFromDump(dump) {
  if (typeof dump !== "string") return null;
  let cookies; try { cookies = JSON.parse(dump); } catch { return null; }
  for (const cookie of Object.values(cookies ?? {})) {
    if (cookie?.name !== SESSION || typeof cookie.value !== "string" || !cookie.value) continue;
    if (/^\.?(?:[^.]+\.)*roblox\.com$/i.test(String(cookie.domain))) return cookie.value;
  }
  return null;
}
async function trySession(value, manual) { storeSession(value, manual); if (await sessionAccepted()) return true; forgetSession(); return false; }
function askForSession(expired) {
  return new Promise((resolve) => {
    const shade = document.createElement("div");
    shade.className = "session";
    shade.innerHTML = `
      <form novalidate aria-labelledby="session-title">
        <h1 id="session-title"></h1>
        <p>If this site has a zaka browser, sign in to roblox.com there (choose the email one-time code), then press Sign in here.</p>
        <p>Or paste the value of your <code>.ROBLOSECURITY</code> cookie. It stays in this browser and is sent only to Roblox, encrypted end to end.</p>
        <input name="cookie" type="password" autocomplete="off" spellcheck="false" aria-label=".ROBLOSECURITY (optional)" aria-describedby="session-error">
        <p class="error" id="session-error" role="alert"></p>
        <div class="actions"><button type="button" class="secondary">Back</button><button type="submit">Sign in</button></div>
      </form>`;
    const form = shade.querySelector("form");
    const input = form.querySelector("input");
    const error = form.querySelector(".error");
    const [back, submit] = form.querySelectorAll("button");
    form.querySelector("h1").textContent = expired ? "Your Roblox session expired" : "Sign in to Roblox";
    const fail = (text) => { error.textContent = text; input.setAttribute("aria-invalid", "true"); input.focus(); };
    input.addEventListener("input", () => { error.textContent = ""; input.removeAttribute("aria-invalid"); });
    back.addEventListener("click", () => { try { parent.location.assign(ORIGIN + "/blox/"); } catch (e) { location.reload(); } });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const pasted = input.value.trim().replace(/^\.ROBLOSECURITY=/, "");
      if (pasted && !pasted.startsWith(SESSION_PREFIX)) return fail("That isn't a .ROBLOSECURITY value.");
      const value = pasted || (await zakaSession());
      if (!value) return fail("No Roblox sign-in found in this site's zaka browser. Paste your .ROBLOSECURITY instead.");
      submit.disabled = true;
      let accepted = false;
      try { accepted = await trySession(value, Boolean(pasted)); }
      catch (err) { forgetSession(); submit.disabled = false; return fail(`Couldn't reach Roblox: ${err.message || err}`); }
      submit.disabled = false;
      if (!accepted) return fail(pasted ? "Roblox rejected that session." : "The sign-in in this site's zaka browser has expired. Sign in there again.");
      shade.remove(); resolve();
    });
    document.body.append(shade); input.focus();
  });
}
async function ensureSession() {
  const saved = savedSession();
  const manual = localStorage.getItem(MANUAL_KEY) === "1";
  const proxied = await zakaSession();
  const order = manual ? [saved, proxied] : [proxied, saved];
  for (const value of new Set(order.filter(Boolean))) { if (await trySession(value, value === saved && manual)) return; }
  return askForSession(saved !== null);
}

const GAME_LINK = /roblox\.com\/(?:[a-z]{2}\/)?games\/([1-9]\d{0,18})/i;
function placeFromInput(text) { const value = text.trim(); if (/^[1-9]\d{0,18}$/.test(value)) return value; return GAME_LINK.exec(value)?.[1] ?? null; }
async function robloxJson(url) {
  const result = await upstream({ url, method: "GET", headers: [["accept", "application/json"]], body: null });
  if (result.status === 429) throw new Error(`Roblox is rate-limiting the Wisp server (${WISP}). Try again in a minute.`);
  if (result.status !== 200) throw new Error(`Roblox answered HTTP ${result.status}`);
  return JSON.parse(new TextDecoder().decode(result.body));
}
async function searchGames(query) {
  const search = await robloxJson(`https://apis.roblox.com/search-api/omni-search?searchQuery=${encodeURIComponent(query)}&sessionId=${crypto.randomUUID()}&pageType=all`);
  const games = (search.searchResults ?? []).filter((g) => g.contentGroupType === "Game").flatMap((g) => g.contents ?? []).filter((g) => g.rootPlaceId && g.universeId).slice(0, 30);
  if (!games.length) return [];
  const icons = await robloxJson(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${games.map((g) => g.universeId).join(",")}&size=150x150&format=Webp&isCircular=false`).catch(() => ({ data: [] }));
  const iconOf = new Map((icons.data ?? []).map((icon) => [icon.targetId, icon.imageUrl]));
  return games.map((g) => ({ placeId: String(g.rootPlaceId), name: g.name, creator: g.creatorName, players: g.playerCount, icon: iconOf.get(g.universeId) }));
}
function play(placeId) { try { parent.location.assign(ORIGIN + "/blox/?placeId=" + placeId); } catch (e) { self.name = JSON.stringify({ ...CTX, search: "?placeId=" + placeId }); location.reload(); } }
function gameItem(game) {
  const item = document.createElement("li");
  const button = document.createElement("button"); button.type = "button";
  const icon = document.createElement("img"); icon.alt = ""; icon.loading = "lazy"; if (game.icon) icon.src = game.icon;
  const name = document.createElement("span"); name.className = "name"; name.textContent = game.name;
  const meta = document.createElement("span"); meta.className = "meta";
  meta.textContent = [game.creator, Number.isFinite(game.players) ? `${game.players.toLocaleString()} playing` : ""].filter(Boolean).join(" · ");
  button.append(icon, name, meta); button.addEventListener("click", () => play(game.placeId)); item.append(button); return item;
}
function showLauncher() {
  const lo = document.getElementById("loading-overlay"); if (lo) lo.hidden = true;
  const launcher = document.createElement("main"); launcher.className = "launcher";
  launcher.innerHTML = `
    <form role="search"><input type="search" placeholder="Search games or paste a game link" aria-label="Search games or paste a game link" autocomplete="off" spellcheck="false"><button type="submit">Search</button></form>
    <p class="launcher-status" role="status"></p><ul class="launcher-games"></ul>`;
  const form = launcher.querySelector("form");
  const input = launcher.querySelector("input");
  const st = launcher.querySelector(".launcher-status");
  const list = launcher.querySelector(".launcher-games");
  let search = 0;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const place = placeFromInput(input.value); if (place) return play(place);
    const query = input.value.trim(); if (!query) return;
    const current = ++search; st.textContent = "Searching…"; list.replaceChildren();
    try { const games = await searchGames(query); if (current !== search) return; st.textContent = games.length ? "" : "No games found."; list.replaceChildren(...games.map(gameItem)); }
    catch (error) { if (current === search) st.textContent = `Search failed: ${error.message || error}`; }
  });
  document.body.append(launcher); input.focus();
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script"); script.src = src; script.onload = resolve;
    script.onerror = () => reject(new Error(`Failed to load ${src}`)); document.body.append(script);
  });
}

async function boot() {
  if (!self.crossOriginIsolated) throw new Error("This page is not cross-origin isolated, so the engine cannot use shared memory.");
  say("Connecting…");
  await transport;
  const placeId = PARAMS.get("placeId");
  if (!placeId || !/^[1-9]\d{0,18}$/.test(placeId)) return showLauncher();
  say("Checking your Roblox session…");
  await ensureSession();
  say("Starting…");
  try {
    const { installBloxWebTransport } = await import(new URL("wt-shim.js", ROOT).href);
    await installBloxWebTransport({ wispUrl: WISP });
  } catch (e) { console.error("[blox] blox-wt install failed; using native WebTransport:", e); }
  const workerMode = (() => {
    try { const v = PARAMS.get("wt"); if (v === "worker" || v === "off") localStorage.setItem("blox.wt", v); return (localStorage.getItem("blox.wt") || "worker") !== "off"; }
    catch (_) { return PARAMS.get("wt") !== "off"; }
  })();
  const NativeWorker = self.Worker;
  if (NativeWorker && !NativeWorker.__bloxWrapped) {
    const origin = ORIGIN;
    const Wrapped = function (url, opts) {
      if (opts && opts.name === "em-pthread" && workerMode && typeof url === "string") {
        try {
          const boot =
            'self.BLOX_WISP=' + JSON.stringify(WISP) + ';self.BLOX_ORIGIN=' + JSON.stringify(origin) + ';' +
            'try{importScripts(' + JSON.stringify(origin + '/blox/blox-wt-worker.js') + ');' +
            'self.__bloxInstallWT(' + JSON.stringify(WISP) + ',' + JSON.stringify(origin + '/blox/blox_wt_bg.wasm') + ');' +
            '}catch(e){console.error("[blox] worker WT shim failed; native WT in this worker:",e);}' +
            'try{importScripts(' + JSON.stringify(origin + '/blox/blox-worker-fetch.js') + ');}catch(e){console.error("[blox] worker fetch shim failed; native fetch in this worker:",e);}' +
            'importScripts(' + JSON.stringify(url) + ');';
          const bootUrl = URL.createObjectURL(new Blob([boot], { type: "text/javascript" }));
          const w = new NativeWorker(bootUrl, opts);
          w.addEventListener("message", (ev) => {
            const d = ev.data;
            if (!d || d.__bloxReq == null) return;
            const id = d.__bloxReq;
            upstream({ url: d.url, method: d.method, headers: d.headers || [], body: d.body }).then((res) => {
              const buf = res.body instanceof ArrayBuffer ? res.body : (res.body && res.body.buffer ? res.body.buffer : new ArrayBuffer(0));
              w.postMessage({ __bloxRes: id, ok: true, status: res.status, statusText: res.statusText, headers: res.headers, body: buf }, buf && buf.byteLength ? [buf] : []);
            }).catch((e) => { w.postMessage({ __bloxRes: id, ok: false, error: String((e && e.message) || e) }); });
          });
          return w;
        } catch (e) { console.error("[blox] worker injection failed; using native worker:", e); }
      }
      return new NativeWorker(url, opts);
    };
    Wrapped.prototype = NativeWorker.prototype; Wrapped.__bloxWrapped = true;
    try { self.Worker = Wrapped; } catch (_) {}
  }
  if (!HAS_JSPI) {
    let asyncifyOk = false;
    try { asyncifyOk = (await fetch(`${ENGINE_BASE}/WasmPlayer.js`, { method: "HEAD" })).ok; } catch (_) {}
    if (!asyncifyOk) { say("This browser can't run Roblox games — it has no WebAssembly JSPI support. Open this on a desktop Chrome or Edge browser."); return; }
  }
  self.__bloxSearch = CTX.search || "";
  self.__wasmLoaderContext = { engineBase: ENGINE_BASE, channel: null, server: "prod" };
  await loadScript(`${ENGINE_BASE}/WasmPlayer.js`);
}

boot().catch((error) => { console.error("[blox]", error); say(error.message || String(error)); });
