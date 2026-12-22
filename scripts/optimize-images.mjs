// Builds the web-ready images in public/ from the originals in assets-src/images.
// Run with: npm run images
//
// Photos get a quiet, consistent grade baked in (so the browser does no filter work)
// and are saved as WebP in two widths for responsive srcset. Product cut-outs are
// only resized and converted.
import sharp from "sharp";
import { mkdir, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = (f) => resolve(root, "assets-src/images", f);
const out = (f) => resolve(root, "public", f);

// name: [widths, isPhoto]
const images = {
  "about-truck": [[800, 1600], true],
  "cat-excavator": [[800, 1600], true],
  "hero-loader": [[800, 1600], true],
  "contact-volvo": [[800, 1600], true],
  volvo: [[900, 1800], true],
  "drill-rig": [[600, 1100], true],
  "card-drill-parts": [[600, 1200], true],
  "card-heavy": [[600, 1200], true],
  komatsu: [[450, 900], true],
  "card-dth": [[600], false],
  "dth-tools": [[657], false],
  "engine-parts": [[474], false],
  lubricants: [[750, 1500], false],
  "parts-range": [[900, 1790], false],
};

const grade = (img) => img.modulate({ saturation: 0.9, brightness: 0.98 }).linear(1.04, -5);

await mkdir(out("images"), { recursive: true });
await mkdir(out("video"), { recursive: true });

let total = 0;
for (const [name, [widths, photo]] of Object.entries(images)) {
  for (const w of widths) {
    const file = out(`images/${name}-${w}.webp`);
    let img = sharp(src(`${name}.jpg`)).rotate().resize({ width: w, withoutEnlargement: true });
    if (photo) img = grade(img);
    await img.webp({ quality: photo ? 74 : 82, effort: 6 }).toFile(file);
    total += (await stat(file)).size;
  }
}

// Logo (rendered from the vector PDF): WebP for the header/footer, 192px PNG for favicon and sharing.
await sharp(src("logo.png")).resize({ width: 240 }).webp({ quality: 90 }).toFile(out("images/logo-240.webp"));
await sharp(src("logo.png")).resize({ width: 192 }).png({ compressionLevel: 9, palette: true }).toFile(out("images/logo.png"));

await sharp(src("logo.png")).resize({ width: 480 }).webp({ quality: 88 }).toFile(out("images/logo-480.webp"));

// Social sharing previews: 1200×630 JPEG (WhatsApp, LinkedIn and others don't all read WebP).
await mkdir(out("images/og"), { recursive: true });
for (const name of ["hero-poster", "about-truck", "cat-excavator", "lubricants", "contact-volvo"]) {
  let img = sharp(src(`${name}.jpg`)).resize({ width: 1200, height: 630, fit: name === "lubricants" ? "contain" : "cover", background: "#ffffff" });
  if (name !== "lubricants") img = grade(img);
  await img.jpeg({ quality: 78, mozjpeg: true }).toFile(out(`images/og/${name}.jpg`));
}

// Hero poster (the first thing people see on the home page).
for (const w of [900, 1920]) {
  const file = out(`video/hero-poster-${w}.webp`);
  await sharp(src("hero-poster.jpg")).resize({ width: w }).webp({ quality: 70, effort: 6 }).toFile(file);
  total += (await stat(file)).size;
}

console.log(`Images written: ${(total / 1024 / 1024).toFixed(2)} MB of WebP`);
