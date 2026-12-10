"use strict";
var CACHE = "zgcdn-v1";
var pref = null;

function parse(u) {
  if (u.hostname.indexOf("jsdelivr.net") >= 0) {
    var m = u.pathname.match(/^\/gh\/([^/]+)\/([^/@]+)(?:@([^/]+))?\/(.*)$/);
    if (m) return { user: m[1], repo: m[2], ref: m[3] || "", rest: m[4] };
  } else if (u.hostname.indexOf("githack.com") >= 0) {
    var g = u.pathname.match(/^\/([^/]+)\/([^/]+)\/([^/]+)\/(.*)$/);
    if (g) return { user: g[1], repo: g[2], ref: g[3], rest: g[4] };
  }
  return null;
}

function builders(p) {
  var at = p.ref ? "@" + p.ref : "";
  var b = ["https://cdn.jsdelivr.net/gh/" + p.user + "/" + p.repo + at + "/" + p.rest];
  if (p.ref) {
    b.push("https://cdn.statically.io/gh/" + p.user + "/" + p.repo + "/" + p.ref + "/" + p.rest);
    b.push("https://rawcdn.githack.com/" + p.user + "/" + p.repo + "/" + p.ref + "/" + p.rest);
  }
  b.push("https://cdn.staticdelivr.com/gh/" + p.user + "/" + p.repo + at + "/" + p.rest);
  b.push("https://gcore.jsdelivr.net/gh/" + p.user + "/" + p.repo + at + "/" + p.rest);
  b.push("https://fastly.jsdelivr.net/gh/" + p.user + "/" + p.repo + at + "/" + p.rest);
  if (p.ref) b.push("https://raw.githubusercontent.com/" + p.user + "/" + p.repo + "/" + p.ref + "/" + p.rest);
  return b;
}

async function handle(req) {
  var u = new URL(req.url);
  var p = parse(u);
  if (!p) return fetch(req);
  var cands = builders(p);
  var order = cands.slice();
  if (pref != null && cands[pref]) {
    order = [cands[pref]].concat(cands.filter(function (_, i) { return i !== pref; }));
  }
  var cache = null;
  try { cache = await caches.open(CACHE); } catch (e) {}
  if (cache) {
    var hit = await cache.match(u.href);
    if (hit) return hit;
  }
  for (var i = 0; i < order.length; i++) {
    try {
      var r = await fetch(order[i], { mode: "cors", credentials: "omit", cache: "force-cache" });
      if (r && r.ok) {
        pref = cands.indexOf(order[i]);
        if (cache) { try { cache.put(u.href, r.clone()); } catch (e) {} }
        return r;
      }
    } catch (e) {}
  }
  return fetch(req).catch(function () { return new Response("", { status: 502 }); });
}

self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  var u;
  try { u = new URL(e.request.url); } catch (x) { return; }
  if (u.hostname.indexOf("jsdelivr.net") >= 0 || u.hostname.indexOf("githack.com") >= 0) {
    e.respondWith(handle(e.request));
  }
});
