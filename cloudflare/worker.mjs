const prefix = "/experiments";
const pagesOrigin = "https://experiments-6ul.pages.dev";
const analyticsPrefix = "/analytics/";
const trackerPath = analyticsPrefix + "script.js";
const eventPath = analyticsPrefix + "event";
const upstreamEventPath = "/api/event";
const plausibleSnippet = `
<script async src="${trackerPath}"></script>
<script>
  window.plausible = window.plausible || function () {
    (window.plausible.q = window.plausible.q || []).push(arguments);
  };
  window.plausible.init = window.plausible.init || function (options) {
    window.plausible.o = options || {};
  };
  window.plausible.init();
</script>`;

async function proxyAnalytics(request, pathname, origin) {
  const isTracker = pathname === trackerPath;
  if (!isTracker && pathname !== eventPath) {
    return new Response("Not found", { status: 404 });
  }
  const methods = isTracker ? ["GET", "HEAD"] : ["POST"];
  if (!methods.includes(request.method)) {
    return new Response("Method not allowed", {
      status: 405,
      headers: { Allow: methods.join(", ") },
    });
  }
  if (!origin) return new Response("Analytics unavailable", { status: 503 });

  if (isTracker) {
    const tracker = new URL("/js/pa-4W9xLdxF7xjxQDFEce41T.js", origin);
    const upstream = await fetch(tracker, { redirect: "manual" });
    if (!upstream.ok) return new Response("Analytics unavailable", { status: 502 });

    const upstreamEndpoint = new URL(upstreamEventPath, origin);
    const source = await upstream.text();
    const script = source.replaceAll(upstreamEndpoint.href, eventPath);
    if (script === source || script.includes(upstreamEndpoint.hostname)) {
      return new Response("Analytics unavailable", { status: 502 });
    }
    return new Response(request.method === "HEAD" ? null : script, {
      headers: {
        "Content-Type": "application/javascript; charset=utf-8",
        "Cache-Control": "public, max-age=60",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const headers = new Headers();
  const forwarded = ["accept", "accept-language", "cache-control", "content-type",
    "origin", "pragma", "referer", "user-agent", "x-debug-request"];
  for (const [name, value] of request.headers) {
    if (forwarded.includes(name) || name.startsWith("sec-ch-ua") || name.startsWith("sec-fetch-")) {
      headers.set(name, value);
    }
  }
  const visitorIp = request.headers.get("cf-connecting-ip");
  if (visitorIp) {
    headers.set("CF-Connecting-IP", visitorIp);
    headers.set("X-Forwarded-For", visitorIp);
  }

  const event = new URL(upstreamEventPath, origin);
  const upstream = await fetch(event, {
    method: "POST",
    headers,
    body: request.body,
    redirect: "manual",
  });
  const responseHeaders = new Headers({ "Cache-Control": "no-store" });
  const dropped = upstream.headers.get("x-plausible-dropped");
  if (dropped) responseHeaders.set("X-Plausible-Dropped", dropped);
  if (upstream.status === 200 && headers.get("x-debug-request") === "true") {
    responseHeaders.set("Content-Type", "application/json");
    return new Response(upstream.body, { headers: responseHeaders });
  }
  const status = upstream.redirected || (upstream.status >= 300 && upstream.status < 400)
    ? 502 : upstream.status;
  return new Response(null, { status, headers: responseHeaders });
}

function publicPath(pathname) {
  const path = pathname === prefix || pathname.startsWith(prefix + "/")
    ? pathname
    : prefix + pathname;
  return path.endsWith("/index.html")
    ? path.slice(0, -"index.html".length)
    : path;
}

function cleanLink(href, target) {
  if (!href || href.startsWith("#")) return href;
  const link = new URL(href, target);
  if (link.origin !== pagesOrigin) return href;
  return publicPath(link.pathname) + link.search + link.hash;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith(analyticsPrefix)) {
      return proxyAnalytics(request, url.pathname, env.PLAUSIBLE_ORIGIN);
    }
    if (url.pathname === prefix) {
      url.pathname += "/";
      return Response.redirect(url.href, 308);
    }
    if (!url.pathname.startsWith(prefix + "/")) {
      return url.hostname === "prokofyev.ch"
        ? fetch(request)
        : new Response("Not found", { status: 404 });
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", {
        status: 405,
        headers: { Allow: "GET, HEAD" },
      });
    }

    const path = url.pathname.slice(prefix.length);
    if (path === prefix || path.startsWith(prefix + "/")) {
      url.pathname = path === prefix ? prefix + "/" : publicPath(path);
      return Response.redirect(url.href, 308);
    }
    if (path.endsWith("/index.html")) {
      url.pathname = publicPath(url.pathname);
      return Response.redirect(url.href, 308);
    }

    const isGallery = path === "/";
    const isManifest = path === "/manifest.json";
    const isGalleryCss = path === "/shared/gallery.css";
    const isShared = path.startsWith("/shared/");
    const target = new URL(pagesOrigin);
    target.pathname = isGallery || isManifest || isShared
      ? path
      : prefix + path;
    target.search = url.search;

    const isPage = !/\.[^/]+$/.test(path) || path.endsWith(".html");
    const mayTransform = isPage || isManifest || isGalleryCss;
    const headers = new Headers();
    for (const name of ["accept", "accept-language"]) {
      const value = request.headers.get(name);
      if (value !== null) headers.set(name, value);
    }
    if (!mayTransform) {
      for (const name of ["range", "if-none-match", "if-modified-since", "if-range"]) {
        const value = request.headers.get(name);
        if (value !== null) headers.set(name, value);
      }
    }

    const response = await fetch(target, {
      method: request.method,
      headers,
      redirect: "manual",
    });
    const responseHeaders = new Headers(response.headers);
    responseHeaders.delete("set-cookie");
    const location = responseHeaders.get("location");
    if (location) {
      const redirect = new URL(location, target);
      if (redirect.origin === pagesOrigin) {
        url.pathname = publicPath(redirect.pathname);
        url.search = redirect.search;
        url.hash = redirect.hash;
        responseHeaders.set("location", url.href);
      }
    }

    const contentType = responseHeaders.get("content-type") || "";
    const isHtml = contentType.includes("text/html");
    const transform = response.ok && (isHtml || isManifest || isGalleryCss);
    if (transform) {
      for (const name of ["etag", "last-modified", "content-length", "content-encoding", "accept-ranges"]) {
        responseHeaders.delete(name);
      }
      responseHeaders.set("cache-control", "no-cache");
    }
    const init = {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    };
    if (!transform || request.method === "HEAD") {
      return new Response(response.body, init);
    }
    if (isManifest) {
      const manifest = await response.json();
      for (const experiment of manifest.experiments) {
        experiment.path = cleanLink(experiment.path, target);
      }
      return new Response(JSON.stringify(manifest), init);
    }
    if (isGalleryCss) {
      const css = await response.text();
      return new Response(css.replaceAll("../experiments/", "../"), init);
    }
    return new HTMLRewriter()
      .on("head", {
        element(element) {
          element.append(plausibleSnippet, { html: true });
        },
      })
      .on("a[href]", {
        element(element) {
          const href = element.getAttribute("href");
          element.setAttribute("href", cleanLink(href, target));
        },
      })
      .transform(new Response(response.body, init));
  },
};
