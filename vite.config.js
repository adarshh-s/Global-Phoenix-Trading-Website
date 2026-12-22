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

export default defineConfig({
  plugins: [htmlPartials()],
  build: {
    rollupOptions: {
      input: Object.fromEntries(pages.map((p) => [p, resolve(root, `${p}.html`)])),
    },
  },
});
