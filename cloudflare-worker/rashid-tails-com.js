/**
 * Cloudflare Worker: "rashid-tails-com"
 * Routes production traffic for https://www.rashid-tails.com and apex https://rashid-tails.com
 * to the backend origin server while preserving CORS, OAuth /__/auth/*, ACME, and GSC verification.
 */

const FREE_AI_STUDIO_ORIGIN = "https://ais-pre-lxu2d3mahgvg2tn575fses-258896307359.asia-southeast1.run.app";
const CANONICAL_ORIGIN = FREE_AI_STUDIO_ORIGIN;
const APEX_HOST = "rashid-tails.com";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. 301 Redirect apex (rashid-tails.com) -> https://www.rashid-tails.com preserving path & query
    if (url.hostname.toLowerCase() === APEX_HOST) {
      return Response.redirect(`${CANONICAL_ORIGIN}${url.pathname}${url.search}`, 301);
    }

    // 2. Optional direct Firebase Auth proxy for OAuth redirect URI (/ __ /auth/handler)
    if (url.pathname.startsWith("/__/auth") && env.FIREBASE_AUTH_DOMAIN) {
      const authUrl = new URL(request.url);
      authUrl.hostname = env.FIREBASE_AUTH_DOMAIN;
      authUrl.protocol = "https:";
      return fetch(new Request(authUrl.toString(), request));
    }

    // 3. Proxy all other traffic (including /.well-known/acme-challenge/* and /google*.html) to origin
    const originBase = env.ORIGIN_URL || CANONICAL_ORIGIN;
    const upstreamUrl = new URL(url.pathname + url.search, originBase);

    const headers = new Headers(request.headers);
    headers.set("X-Forwarded-Host", CANONICAL_HOST);
    headers.set("X-Forwarded-Proto", "https");

    const response = await fetch(new Request(upstreamUrl.toString(), {
      method: request.method,
      headers,
      body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
      redirect: "manual",
    }));

    return response;
  },
};
