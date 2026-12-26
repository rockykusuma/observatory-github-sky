import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Vercel runs api/sky.js in production; this does the same for the dev and
// preview servers, following the /sky rewrites in vercel.json.
function skyFunction() {
  const VIEWS = { "": "page", "/card.png": "card", "/badge.svg": "badge" };
  const use = (server) => {
    server.middlewares.use(async (req, res, next) => {
      const url = new URL(req.url, `http://${req.headers.host}`);
      const [, user, file = ""] = url.pathname.match(/^\/sky\/([^/]+)(\/[^/]+)?$/) ?? [];
      if (!user || !(file in VIEWS)) return next();
      try {
        const { GET } = await import("./api/sky.js");
        const out = await GET(new Request(`${url.origin}/api/sky?view=${VIEWS[file]}&user=${user}`));
        res.writeHead(out.status, Object.fromEntries(out.headers));
        res.end(Buffer.from(await out.arrayBuffer()));
      } catch (e) {
        next(e);
      }
    });
  };
  return { name: "sky-function", configureServer: use, configurePreviewServer: use };
}

export default defineConfig({
  plugins: [react(), skyFunction()],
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
