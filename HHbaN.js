importScripts('/stuff/loz2PSkv/WBv0kYC0.js');
importScripts('/v1/all.js');
importScripts("/js/h.js");

const PFX_V1 = "/zv1/";
const PFX_V2 = "/TxRQenir/";

const blockedKeywords = _c.theBadKeywords;
const passthroughPatterns = [/education\/\/g(?:@|%40)mez/i];

const { __60745ServiceWorker } = __60745LoadWorker();
const zv1 = new __60745ServiceWorker();

function zkDec(s) {
	if (!s) return s;
	var k = [122, 107, 51, 57, 49, 51, 120, 111, 114];
	function hx(str) { var n = str.length >> 1, b = new Uint8Array(n); for (var i = 0; i < n; i++) { b[i] = parseInt(str.substr(i * 2, 2), 16) ^ k[i % k.length]; } try { return new TextDecoder().decode(b); } catch (e) { return str; } }
	function hl(str) { var h = 0; while (h < str.length && "0123456789abcdefABCDEF".indexOf(str.charAt(h)) >= 0) h++; return h - (h % 2); }
	var h = hl(s), out = hx(s.slice(0, h)), rest = s.slice(h);
	if (rest.charAt(0) === "#") { var hh = hl(rest.slice(1)); if (hh > 0) return out + "#" + hx(rest.substr(1, hh)) + rest.slice(1 + hh); }
	return out + rest;
}

function h7568(str) {
	if (!str) return false;
	let decoded = str;
	try { decoded = decodeURIComponent(str); } catch (e) {}
	return passthroughPatterns.some((re) => re.test(str) || re.test(decoded));
}

function h7561(url) {
	const match = new URL(url).pathname.match(/^\/TxRQenir\/[a-z0-9]+\/[a-z0-9]+\/(.*)$/i);
	if (!match) return null;
	try { return zkDec(match[1]); } catch (e) { return match[1]; }
}

function isBlocked(host, fullUrl) {
	return blockedKeywords.some((keyword) => host.includes(keyword) || fullUrl.includes(keyword));
}

function blockedResponse() {
	return new Response(
		`<!doctype html><html lang="en"><meta charset="UTF-8"><meta content="width=device-width,initial-scale=1" name="viewport"><title>bro...</title><style>body{background-color:#000;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;font-family:sans-serif}h1{color:#fff;margin:0;font-size:2rem}</style><h1>gooner detected bro get a life and touch some grass and if you go to my school deadass i might tell the teacher but idk...</h1>`,
		{ status: 403, headers: { "Content-Type": "text/html; charset=utf-8", "Cross-Origin-Embedder-Policy": "require-corp" } }
	);
}

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => { event.waitUntil(clients.claim()); });

async function handleRequest(event) {
	const url = event.request.url;
	const match = new URL(url).pathname.match(/^\/TxRQenir\/[a-z0-9]+\/[a-z0-9]+\/(.*)$/i);
	if (match) {
		try {
			const parsedUrl = new URL(zkDec(match[1]));
			if (isBlocked(parsedUrl.hostname, parsedUrl.href)) return blockedResponse();
		} catch (e) {}
	}
	return $K5qkWTpAController.route(event);
}

async function handleV1(event) {
	try { await zv1.loadConfig(); } catch (e) {}
	try {
		const m = new URL(event.request.url).pathname.match(/^\/zv1\/(.*)$/);
		if (m) {
			const parsed = new URL(zkDec(m[1]));
			if (isBlocked(parsed.hostname, parsed.href)) return blockedResponse();
		}
	} catch (e) {}
	return zv1.fetch(event);
}

self.addEventListener("fetch", (event) => {
	const url = event.request.url;
	let pathname;
	try { pathname = new URL(url).pathname; } catch (e) { return; }

	if (pathname.startsWith(PFX_V1)) {
		event.respondWith(handleV1(event));
		return;
	}

	if (h7568(url) || h7568(h7561(url))) return;

	if ($K5qkWTpAController.shouldRoute(event)) {
		event.respondWith(handleRequest(event));
	}
});
