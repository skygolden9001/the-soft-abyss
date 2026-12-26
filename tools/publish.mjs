#!/usr/bin/env node
/* Builds a ready-to-host copy of the site in dist/. No dependencies.

     node tools/publish.mjs [--url https://your-site.example] [--support https://your-payment-link]

   Every page becomes self-contained (shared CSS, JS and icon are inlined) and the
   homepage becomes index.html. --url adds link-preview images and canonical
   addresses. --support adds a "Fuel the Archive" link to the homepage. */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const HOME = "soft-abyss-homepage.html";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "prototypes");
const out = join(root, "dist");

function fail(message) {
  console.error(message);
  process.exit(1);
}

function webAddress(name, value) {
  if (value === undefined) return null;
  let url;
  try { url = new URL(value); } catch { fail(`--${name} is not a full web address: ${value}`); }
  if (url.protocol !== "https:" && url.protocol !== "http:") fail(`--${name} must start with https:// or http://`);
  return url;
}

let options;
try {
  options = parseArgs({ options: { url: { type: "string" }, support: { type: "string" } } }).values;
} catch (e) { fail(e.message); }

const site = webAddress("url", options.url);
if (site) {
  site.search = site.hash = "";
  if (!site.pathname.endsWith("/")) site.pathname += "/";
}
const support = webAddress("support", options.support);

const attr = (value) => String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const read = (name) => readFileSync(join(src, name), "utf8");
const css = read("sanctuary.css");
const js = read("sanctuary.js");
const sound = read("sanctuary-sound.js");
const icon = "data:image/svg+xml," + encodeURIComponent(read("favicon.svg").trim());

/* Stops the build if a page no longer contains what we expect to replace. */
function swap(html, page, from, to) {
  if (html.split(from).length !== 2) fail(`${page}: expected exactly one ${from}`);
  return html.replace(from, () => to);
}

const pages = readdirSync(src).filter((name) => name.endsWith(".html"));
mkdirSync(join(out, "previews"), { recursive: true });

for (const page of pages) {
  const target = page === HOME ? "index.html" : page;
  let html = read(page);
  html = swap(html, page, '<link rel="stylesheet" href="sanctuary.css" />', `<style>\n${css}</style>`);
  html = swap(html, page, '<script src="sanctuary.js"></script>', `<script>\n${js}</script>`);
  const soundTag = '<script src="sanctuary-sound.js"></script>';
  if (html.includes(soundTag)) html = swap(html, page, soundTag, `<script>\n${sound}</script>`);
  html = swap(html, page, 'href="favicon.svg"', `href="${icon}"`);
  html = html.replaceAll(`href="${HOME}`, 'href="index.html');

  if (site) {
    const address = new URL(page === HOME ? "" : target, site).href;
    const preview = page.replace(".html", ".png");
    copyFileSync(join(src, "previews", preview), join(out, "previews", preview));
    const title = html.match(/<title>(.*?)<\/title>/)[1];
    html = swap(html, page, '<meta name="twitter:card" content="summary" />', [
      `<link rel="canonical" href="${attr(address)}" />`,
      `<meta property="og:url" content="${attr(address)}" />`,
      `<meta property="og:image" content="${attr(new URL("previews/" + preview, site).href)}" />`,
      '<meta property="og:image:width" content="1200" />',
      '<meta property="og:image:height" content="630" />',
      `<meta property="og:image:alt" content="${title.replace(/"/g, "&quot;")}" />`,
      '<meta name="twitter:card" content="summary_large_image" />'
    ].join("\n  "));
  }
  if (support && page === HOME) {
    html = swap(html, page, '<div class="support__actions">',
      `<div class="support__actions">\n          <a class="btn btn--ghost" id="support-link" href="${attr(support.href)}">Fuel the Archive</a>`);
  }
  writeFileSync(join(out, target), html);
}

console.log(`${pages.length} pages written to dist/`);
if (!site) console.log("No --url given: link-preview images were left out.");
if (!support) console.log("No --support given: the homepage offers only the share button.");
