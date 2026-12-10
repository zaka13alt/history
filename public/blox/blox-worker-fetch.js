(function () {
  var ORIGIN = self.BLOX_ORIGIN || "";
  function isCross(url) {
    try { return /^https?:/.test(url) && new URL(url, ORIGIN || undefined).origin !== ORIGIN; }
    catch (e) { return false; }
  }
  var seq = 0;
  var pending = Object.create(null);
  self.addEventListener("message", function (ev) {
    var d = ev.data;
    if (!d || d.__bloxRes == null) return;
    var p = pending[d.__bloxRes];
    if (!p) return;
    delete pending[d.__bloxRes];
    p(d);
  });
  function relay(url, method, headers, body) {
    return new Promise(function (resolve, reject) {
      var id = ++seq;
      pending[id] = function (d) { if (d.ok) resolve(d); else reject(new Error(d.error || "relay failed")); };
      try { self.postMessage({ __bloxReq: id, url: url, method: method, headers: headers, body: body || null }, body && body.byteLength ? [body] : []); }
      catch (e) { delete pending[id]; reject(e); }
    });
  }
  function toResponse(d) {
    var h = new Headers();
    (d.headers || []).forEach(function (p) { try { h.append(p[0], p[1]); } catch (e) {} });
    var status = d.status === 204 || d.status === 304 ? d.status : (d.status || 200);
    return new Response(d.body, { status: status, statusText: d.statusText || "", headers: h });
  }
  var NativeFetch = self.fetch ? self.fetch.bind(self) : null;
  self.fetch = function (input, init) {
    try {
      var url = (typeof input === "string") ? input : (input && input.url);
      if (url && isCross(url)) {
        init = init || {};
        var isReq = (typeof Request !== "undefined") && (input instanceof Request);
        var method = ((isReq ? input.method : init.method) || "GET").toUpperCase();
        var hdrs = [];
        try { new Headers((isReq ? input.headers : init.headers) || {}).forEach(function (v, k) { hdrs.push([k, v]); }); } catch (e) {}
        var bodySrc = (isReq && method !== "GET" && method !== "HEAD") ? input.clone() : (init.body != null ? new Response(init.body) : null);
        var run = function (buf) { return relay(url, method, hdrs, buf).then(toResponse); };
        return bodySrc ? bodySrc.arrayBuffer().then(run) : run(null);
      }
    } catch (e) {}
    return NativeFetch ? NativeFetch(input, init) : Promise.reject(new Error("no fetch"));
  };

  var NativeXHR = self.XMLHttpRequest;
  if (NativeXHR) {
    self.XMLHttpRequest = function () {
      var xhr = new NativeXHR();
      var proxied = null;
      var open = xhr.open;
      xhr.open = function (method, url) {
        try { if (isCross(url)) { proxied = { method: String(method || "GET").toUpperCase(), url: String(url), headers: [] }; return; } }
        catch (e) {}
        return open.apply(xhr, arguments);
      };
      var setHeader = xhr.setRequestHeader;
      xhr.setRequestHeader = function (k, v) { if (proxied) { proxied.headers.push([k, v]); return; } return setHeader.call(xhr, k, v); };
      var send = xhr.send;
      xhr.send = function (body) {
        if (!proxied) return send.call(xhr, body);
        var self2 = xhr;
        var go = function (buf) {
          relay(proxied.url, proxied.method, proxied.headers, buf).then(function (d) {
            var out = d.body;
            Object.defineProperty(self2, "status", { configurable: true, get: function () { return d.status; } });
            Object.defineProperty(self2, "statusText", { configurable: true, get: function () { return d.statusText || ""; } });
            Object.defineProperty(self2, "responseURL", { configurable: true, get: function () { return proxied.url; } });
            Object.defineProperty(self2, "readyState", { configurable: true, get: function () { return 4; } });
            var rt = self2.responseType;
            var response;
            if (rt === "arraybuffer") response = out;
            else if (rt === "blob") response = new Blob([out]);
            else if (rt === "json") { try { response = JSON.parse(new TextDecoder().decode(out)); } catch (e) { response = null; } }
            else response = new TextDecoder().decode(out);
            Object.defineProperty(self2, "response", { configurable: true, get: function () { return response; } });
            if (rt === "" || rt === "text") Object.defineProperty(self2, "responseText", { configurable: true, get: function () { return typeof response === "string" ? response : ""; } });
            var hdr = (d.headers || []).map(function (p) { return p[0] + ": " + p[1]; }).join("\r\n") + "\r\n";
            self2.getAllResponseHeaders = function () { return hdr; };
            self2.getResponseHeader = function (n) { var f = (d.headers || []).find(function (p) { return p[0].toLowerCase() === String(n).toLowerCase(); }); return f ? f[1] : null; };
            var fire = function (t) { try { self2.dispatchEvent(new ProgressEvent(t)); } catch (e) { try { if (self2["on" + t]) self2["on" + t](new ProgressEvent(t)); } catch (x) {} } };
            fire("readystatechange"); fire("load"); fire("loadend");
          }).catch(function () { try { self2.dispatchEvent(new ProgressEvent("error")); } catch (x) {} });
        };
        if (body != null) { new Response(body).arrayBuffer().then(go); } else go(null);
      };
      return xhr;
    };
    self.XMLHttpRequest.prototype = NativeXHR.prototype;
  }
})();
