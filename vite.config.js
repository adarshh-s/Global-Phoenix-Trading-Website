import { defineConfig } from "vite";
import { resolve, dirname, basename } from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const pages = ["index", "about", "products", "lubricants", "contact"];

/**
 * Shared header / footer / CTA without a framework.
 * In any page, <!-- @include name --> is replaced with partials/name.html.
 * Links marked data-page="<page>" get aria-current="page" on that page.
 */
function htmlPartials() {
  return {
    name: "html-partials",
    transformIndexHtml: {
      order: "pre",
      handler(html, ctx) {
        const page = basename(ctx.filename, ".html");
        return html.replace(/<!--\s*@include\s+([\w-]+)\s*-->/g, (_, name) =>
          readFileSync(resolve(root, "partials", `${name}.html`), "utf8").replaceAll(
            `data-page="${page}"`,
            `data-page="${page}" aria-current="page"`
          )
        );
      },
    },
    handleHotUpdate({ file, server }) {
      if (file.includes(`${root}/partials/`)) server.ws.send({ type: "full-reload" });
    },
  };
}

/**
 * Preload the two Latin font files so text renders in Geist from the first paint
 * (no layout jump when the web font swaps in). Build only: needs hashed names.
 */
function preloadFonts() {
  return {
    name: "preload-fonts",
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        if (!ctx.bundle) return html;
        const fonts = Object.keys(ctx.bundle).filter((f) => /geist(-mono)?-latin-wght-normal-[\w-]+\.woff2$/.test(f));
        return {
          html,
          tags: fonts.map((f) => ({
            tag: "link",
            attrs: { rel: "preload", as: "font", type: "font/woff2", href: `/${f}`, crossorigin: "" },
            injectTo: "head-prepend",
          })),
        };
      },
    },
  };
}

export default defineConfig({
  plugins: [htmlPartials(), preloadFonts()],
  build: {
    rollupOptions: {
      input: Object.fromEntries(pages.map((p) => [p, resolve(root, `${p}.html`)])),
    },
  },
});
