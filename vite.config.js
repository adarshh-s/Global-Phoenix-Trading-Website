import { defineConfig } from "vite";
import { resolve, dirname, basename } from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const pages = ["index", "about", "products", "contact", "404"];

/* ---------- SEO: one place for the site's address, company facts and page names ---------- */
const SITE = "https://www.gpt-co.com";
const PAGE_NAMES = { about: "About us", products: "Products", contact: "Contact" };
const pageUrl = (page) => (page === "index" ? `${SITE}/` : `${SITE}/${page}`);

const organization = {
  "@type": "Organization",
  "@id": `${SITE}/#organization`,
  name: "Global Phoenix Trading FZC",
  alternateName: "Global Phoenix Trading",
  url: `${SITE}/`,
  logo: `${SITE}/images/logo.png`,
  image: `${SITE}/images/og/hero-poster.jpg`,
  description:
    "Specialist supplier of spare parts and tools for the mining industry: drill rig parts, heavy equipment parts, DTH drilling tools, and grease and lubricants.",
  foundingDate: "2025",
  email: "info@gpt-co.com",
  telephone: "+971521710484",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Ajman",
    addressRegion: "Ajman Free Zone",
    addressCountry: "AE",
  },
  areaServed: "Worldwide",
  knowsAbout: ["Drill rig spare parts", "Heavy equipment spare parts", "DTH drilling tools", "Grease and lubricants"],
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Mining spare parts and tools",
    itemListElement: [
      ["Drill rig parts", "Spare parts for Sandvik and Epiroc drill rigs", "drill-rig-parts"],
      ["Heavy equipment parts", "Spare parts for Komatsu, CAT and Volvo machines", "heavy-equipment"],
      ["DTH drilling tools", "Drill pipes, subs, DTH hammers, hammer spares and button bits", "dth-tools"],
      ["Grease and lubricants", "Greases, rock drill oil, engine, hydraulic, gear and compressor oils", "lubricants"],
    ].map(([name, description, id]) => ({
      "@type": "Offer",
      itemOffered: { "@type": "Product", name, description, url: `${SITE}/products#${id}` },
    })),
  },
  contactPoint: {
    "@type": "ContactPoint",
    contactType: "sales",
    telephone: "+971521710484",
    email: "info@gpt-co.com",
    availableLanguage: ["English"],
  },
};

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
 * Per-page SEO tags generated from the title and description already in each page:
 * canonical URL, Open Graph / Twitter tags with absolute URLs, and JSON-LD
 * (organisation, website, page and breadcrumb). The 404 page gets noindex instead.
 */
function seo() {
  return {
    name: "seo",
    transformIndexHtml: {
      order: "pre",
      handler(html, ctx) {
        const page = basename(ctx.filename, ".html");
        const attr = (re) => (html.match(re) || [])[1];
        const title = attr(/<title>([^<]*)<\/title>/);
        const description = attr(/<meta name="description" content="([^"]*)"/);

        // Social cards need absolute image URLs.
        html = html.replace(/(<meta property="og:image" content=")\//, `$1${SITE}/`);

        if (page === "404") {
          return { html, tags: [{ tag: "meta", attrs: { name: "robots", content: "noindex, follow" }, injectTo: "head" }] };
        }

        const url = pageUrl(page);
        const image = attr(/<meta property="og:image" content="([^"]*)"/);
        const meta = (key, value, name = "property") => ({ tag: "meta", attrs: { [name]: key, content: value }, injectTo: "head" });
        const tags = [
          { tag: "link", attrs: { rel: "canonical", href: url }, injectTo: "head" },
          meta("og:type", "website"),
          meta("og:url", url),
          meta("og:locale", "en_GB"),
          meta("twitter:card", "summary_large_image", "name"),
          meta("twitter:title", attr(/<meta property="og:title" content="([^"]*)"/) || title, "name"),
          meta("twitter:description", description, "name"),
        ];
        if (!/property="og:description"/.test(html)) tags.push(meta("og:description", description));
        if (image) tags.push(meta("og:image:width", "1200"), meta("og:image:height", "630"), meta("twitter:image", image, "name"));

        const graph = [
          organization,
          {
            "@type": { about: "AboutPage", contact: "ContactPage" }[page] || "WebPage",
            "@id": `${url}#webpage`,
            url,
            name: title,
            description,
            isPartOf: { "@id": `${SITE}/#website` },
            about: { "@id": `${SITE}/#organization` },
            inLanguage: "en",
            ...(image && { primaryImageOfPage: { "@type": "ImageObject", url: image } }),
          },
        ];
        if (page === "index") {
          graph.push({
            "@type": "WebSite",
            "@id": `${SITE}/#website`,
            url: `${SITE}/`,
            name: "Global Phoenix Trading FZC",
            publisher: { "@id": `${SITE}/#organization` },
            inLanguage: "en",
          });
        } else {
          graph.push({
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
              { "@type": "ListItem", position: 2, name: PAGE_NAMES[page], item: url },
            ],
          });
        }
        tags.push({
          tag: "script",
          attrs: { type: "application/ld+json" },
          children: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }),
          injectTo: "head",
        });
        return { html, tags };
      },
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
  plugins: [htmlPartials(), seo(), preloadFonts()],
  build: {
    rollupOptions: {
      input: Object.fromEntries(pages.map((p) => [p, resolve(root, `${p}.html`)])),
    },
  },
});
