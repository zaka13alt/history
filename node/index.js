import { FinalWisp } from "finalwisp-server-node";
import { createServer } from "node:http";
import { connect } from "node:net";
import { readFileSync } from "node:fs";
import detect from "detect-port";
import { createUseCounter } from "./use.js";
import { createChat } from "./chat.js";
import { createAuth } from "./auth.js";
import { createTabs } from "./tabs.js";
import { createFlare } from "./flare.js";
import { handlePasswordVerify } from "./password.js";

const userConfig = JSON.parse(
  readFileSync(new URL("./config.json", import.meta.url), "utf8")
);

// epoxy-server listens on 127.0.0.1:4444; the main app on :3000 forwards
// /wisp/ WebSocket upgrades to it.
const EPOXY_HOST = "127.0.0.1";
const EPOXY_PORT = 4444;
const APP_PORT = 3000;
const SOCKS_HOST = "10.200.0.2"; // kernel-WireGuard Mullvad netns SOCKS, reached over veth
const SOCKS_PORT = 1080;

// Probe the kernel-WG SOCKS in the netns; if it's down, dial upstreams directly.
const probeSocks = () => new Promise((resolve) => {
  const s = connect(SOCKS_PORT, SOCKS_HOST);
  s.setTimeout(2000);
  s.on("connect", () => { s.destroy(); resolve(true); });
  s.on("error", () => resolve(false));
  s.on("timeout", () => { s.destroy(); resolve(false); });
});
// At boot node-app may start before the kernel-WG SOCKS netns is ready; wait for it
// (up to ~40s) rather than silently falling back to direct/untunneled connections.
let socksUp = false;
for (let i = 0; i < 20 && !socksUp; i++) {
  socksUp = await probeSocks();
  if (!socksUp) await new Promise((r) => setTimeout(r, 2000));
}
if (!socksUp) {
  console.error(`socks5 ${SOCKS_HOST}:${SOCKS_PORT} not reachable; starting without proxy (direct connections)`);
}
function buildWispOptions(up) {
  const proxyOptions = up
    ? { socks5: { host: SOCKS_HOST, port: SOCKS_PORT, remoteDns: false } }
    : {};
  return {
    ...userConfig,
    host: EPOXY_HOST,
    port: EPOXY_PORT,
    prefix: "/wisp",
    ...proxyOptions,
    extraArgs: ["--dns-server", "1.1.1.3", "--dns-server", "1.0.0.3"],
    useRealIpHeaders: true, // log the real client IP we pass along
    logLevel: "error", // only errors are printed (to stderr)
  };
}

// finalwisp has no built-in direct fallback ("if the proxy fails, the stream fails"), so we switch its
// upstream at this layer: run via the socks when it is up, direct when it is down.
let wisp = null;
let wispSocksUp = null;
async function launchWisp(up) {
  wisp = new FinalWisp(buildWispOptions(up));
  await wisp.listen();
  wispSocksUp = up;
  console.error(`finalwisp up on ${EPOXY_HOST}:${EPOXY_PORT} (${up ? `via socks ${SOCKS_HOST}:${SOCKS_PORT}` : "direct"})`);
}
try {
  await launchWisp(socksUp);
} catch (err) {
  console.error("finalwisp failed to start:", err.message);
  if (socksUp) {
    try { await launchWisp(false); console.error("started direct after the socks start failed"); }
    catch (e2) { console.error("direct start failed:", e2.message); process.exit(1); }
  } else {
    process.exit(1);
  }
}

// Watch the socks port: on a transition, relaunch finalwisp direct <-> via socks. A failed socks relaunch
// falls back to direct so the proxy never stays down because the socks is unreachable.
let relaunching = false;
setInterval(async () => {
  if (relaunching) return;
  let up;
  try { up = await probeSocks(); } catch { up = false; }
  if (up === wispSocksUp) return;
  relaunching = true;
  try {
    console.error(`socks ${up ? "came up" : "went down"}; relaunching finalwisp ${up ? "via socks" : "direct"}`);
    try { await wisp.close(); } catch (e) { console.error("wisp close during relaunch:", e.message); }
    try {
      await launchWisp(up);
    } catch (err) {
      console.error("finalwisp relaunch failed:", err.message);
      if (up) {
        try { await launchWisp(false); console.error("fell back to direct"); }
        catch (e2) { console.error("direct fallback failed:", e2.message); wispSocksUp = null; }
      } else {
        wispSocksUp = null;
      }
    }
  } finally {
    relaunching = false;
  }
}, 15000);

function routeToEpoxy(req, socket, head) {
  const upstream = connect(EPOXY_PORT, EPOXY_HOST);
  const lines = [`${req.method} ${req.url} HTTP/${req.httpVersion}`];
  for (let i = 0; i < req.rawHeaders.length; i += 2) {
    if (/^x-(real-ip|forwarded-for)$/i.test(req.rawHeaders[i])) continue;
    lines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
  }
  lines.push(`X-Real-IP: ${socket.remoteAddress}`);
  upstream.write(lines.join("\r\n") + "\r\n\r\n");
  if (head?.length) upstream.write(head);
  socket.pipe(upstream).pipe(socket);
  const close = () => { socket.destroy(); upstream.destroy(); };
  upstream.on("error", (err) => {
    // resets/broken pipes are normal disconnects; anything else means epoxy is unreachable
    if (err.code !== "ECONNRESET" && err.code !== "EPIPE") console.error("epoxy forward error:", err.message);
    close();
  });
  socket.on("error", close);
}

const useCounter = createUseCounter();
const auth = createAuth();
const chat = createChat(auth);
const tabs = createTabs(auth);
const flare = createFlare();

const server = createServer(async (req, res) => {
  if (await handlePasswordVerify(req, res)) return;
  if (await auth.handleHttp(req, res)) return;
  if (await tabs.handleHttp(req, res)) return;
  if (await flare.handleHttp(req, res)) return;
  res.writeHead(426, { Upgrade: "websocket", Connection: "Upgrade" });
  res.end();
});
server.on("upgrade", (req, socket, head) => {
  if (useCounter.handleUpgrade(req, socket, head)) return;
  if (chat.handleUpgrade(req, socket, head)) return;
  if (req.url.startsWith("/wisp/")) return routeToEpoxy(req, socket, head);
  socket.destroy();
});
server.on("error", (err) => {
  console.error("app server error:", err.message);
  process.exit(1);
});
server.listen(APP_PORT);

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, async () => {
    server.close();
    await wisp.close();
    process.exit(0);
  });
}
