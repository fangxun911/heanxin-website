// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

// GitHub Pages project page deployment.
// Live URL: https://fangxun911.github.io/heanxin-website/
// `base` MUST match the repository name, otherwise CSS/images/links 404.
// Tailwind v4 is wired through PostCSS (postcss.config.mjs) for compatibility
// with Astro's rolldown-based Vite, instead of the @tailwindcss/vite plugin.
const base = "/heanxin-website";

export default defineConfig({
  site: "https://fangxun911.github.io",
  base,
  trailingSlash: "ignore",
  integrations: [sitemap()],
  vite: {
    plugins: [
      {
        name: "skip-prebundle-during-static-build",
        configResolved(config) {
          // Astro's content sync creates a temporary Vite server during a build.
          // Static output needs no development dependency prebundling.
          if (config.mode !== "production") return;
          config.optimizeDeps.include = [];
          for (const environment of Object.values(config.environments ?? {})) {
            if (environment.optimizeDeps) environment.optimizeDeps.include = [];
          }
        },
      },
    ],
  },
  // Legacy URLs from earlier site versions. Static redirects do not add `base` themselves.
  redirects: {
    "/services": `${base}/capabilities`,
    "/mold-capability": `${base}/capabilities`,
    "/showcase": `${base}/products`,
  },
});
