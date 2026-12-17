zakaon.top

a web proxy site with some features, games, chat and more
fully open source and self hostable

*[Join our Discord for more Links if zakaon.top is blocked!](https://discord.gg/hQNRFCKPd)*

BYOD
so you can make your own link for zaka without hosting anything also 
```

just use any domain (FreeDNS, your own, whatever)
and set a A record to 135.148.218.234 (AAAA IPv6 record of 2604:2dc0:101:200::6053 is recommended but not needed at all)
and if you want join the discord using the link above and put your link in the community links channel
```

Cloudflare solver (optional)

Some sites throw a full Cloudflare "managed challenge" / Turnstile that an in-browser proxy can't clear on its own. If you run with FlareSolverr enabled, the launcher will detect such a challenge, hand the URL to FlareSolverr to solve, and inject the resulting cf_clearance cookie into the proxy so the page loads normally.

To enable it:

```
set the env var FLARE=true
```

- Docker: build with `--build-arg FLARE=true` (this installs FlareSolverr + chromium and defaults the runtime env to on). The container then exposes the helper at `/flare/<url>`.
- Manual: run FlareSolverr yourself (default http://127.0.0.1:8191/v1) and start the node app with `FLARE=true`. Override the FlareSolverr endpoint with `FLARESOLVERR_URL`, and optionally route its traffic through a proxy with `FLARE_PROXY=socks5://host:port` (useful when the host IP itself is flagged by Cloudflare).

cf_clearance is bound to the solving IP, so FlareSolverr and the proxy's own exit should share an IP (i.e. just run both on the same box) for the injected cookie to stay valid.
