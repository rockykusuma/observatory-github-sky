import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Vercel runs api/*.js in production; this does the same for the dev and
// preview servers, following the rewrites in vercel.json.
function apiFunctions() {
  const VIEWS = { "": "page", "/card.png": "card", "/badge.svg": "badge" };
  const use = (server) => {
    server.middlewares.use(async (req, res, next) => {
      const url = new URL(req.url, `http://${req.headers.host}`);
      const [, user, file = ""] = url.pathname.match(/^\/sky\/([^/]+)(\/[^/]+)?$/) ?? [];
      const target =
        url.pathname === "/feed.xml" ? "feed" : user && file in VIEWS && `sky?view=${VIEWS[file]}&user=${user}`;
      if (!target) return next();
      try {
        const { GET } = target === "feed" ? await import("./api/feed.js") : await import("./api/sky.js");
        const out = await GET(new Request(`${url.origin}/api/${target}`));
        res.writeHead(out.status, Object.fromEntries(out.headers));
        res.end(Buffer.from(await out.arrayBuffer()));
      } catch (e) {
        next(e);
      }
    });
  };
  return { name: "api-functions", configureServer: use, configurePreviewServer: use };
}

export default defineConfig({
  plugins: [react(), apiFunctions()],
  server: {
    proxy: {
      // GitHub's trending page has no API and blocks browser CORS —
      // proxy it through the dev server. (In production, replicate with
      // a serverless rewrite, e.g. Vercel/Netlify.)
      "/gh-trending": {
        target: "https://github.com",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/gh-trending/, "/trending"),
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        },
      },
    },
  },
});
