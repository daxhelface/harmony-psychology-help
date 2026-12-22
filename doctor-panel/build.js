const fs = require("node:fs/promises");
const path = require("node:path");
const countryData = require("i18n-iso-countries");
const { pages } = require("./public-pages");

const panelDir = __dirname;
const projectDir = path.resolve(panelDir, "..");
const outputDir = path.join(panelDir, "dist");
const siteUrl = (
  process.env.SITE_URL ||
  process.env.URL ||
  "https://sikio-chart.netlify.app"
).replace(/\/+$/, "");

countryData.registerLocale(require("i18n-iso-countries/langs/en.json"));

function readEnvFile(contents) {
  const values = {};
  for (const line of contents.split(/\r?\n/)) {
    const match = line
      .match(/^\s*(EXPO_PUBLIC_SUPABASE_[A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (match) {
      values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, "$2");
    }
  }
  return values;
}

function escapeHtmlAttribute(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function getCountryFlag(code) {
  return String.fromCodePoint(
    ...Array.from(code, (letter) => 0x1f1e6 + letter.charCodeAt(0) - 65),
  );
}

async function build() {
  let envFile = {};
  try {
    envFile = readEnvFile(
      await fs.readFile(path.join(projectDir, ".env"), "utf8"),
    );
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  const supabaseUrl =
    process.env.EXPO_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    envFile.EXPO_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey =
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    envFile.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      "Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env.",
    );
  }

  const portalTemplate = await fs.readFile(
    path.join(panelDir, "index.html.template"),
    "utf8",
  );
  const publicTemplate = await fs.readFile(
    path.join(panelDir, "public-site.html.template"),
    "utf8",
  );
  const countryOptions = Object.entries(
    countryData.getNames("en", { select: "official" }),
  )
    .filter(([code]) => code.length === 2)
    .sort((left, right) => left[1].localeCompare(right[1]))
    .map(
      ([code, name]) =>
        `<option value="${escapeHtmlAttribute(code)}">${getCountryFlag(code)} ${escapeHtmlAttribute(name)}</option>`,
    )
    .join("\n        ");

  const portalHtml = portalTemplate
    .replace("__SUPABASE_URL__", escapeHtmlAttribute(supabaseUrl))
    .replace("__SUPABASE_ANON_KEY__", escapeHtmlAttribute(supabaseAnonKey))
    .replace("__COUNTRY_OPTIONS__", countryOptions)
    .replace("__SITE_URL__", escapeHtmlAttribute(siteUrl));

  await fs.rm(outputDir, { recursive: true, force: true });
  await Promise.all([
    fs.mkdir(path.join(outputDir, "assets", "images"), { recursive: true }),
    fs.mkdir(path.join(outputDir, "doctor-login"), { recursive: true }),
  ]);
  await fs.mkdir(path.join(outputDir, "utils"), { recursive: true });
  const writes = [
    fs.copyFile(
      path.join(panelDir, "doctor-portal.js"),
      path.join(outputDir, "doctor-portal.js"),
    ),
    fs.copyFile(
      path.join(projectDir, "assets", "images", "icon.png"),
      path.join(outputDir, "assets", "images", "icon.png"),
    ),
    fs.copyFile(
      path.join(projectDir, "utils", "chat-crypto.mjs"),
      path.join(outputDir, "utils", "chat-crypto.mjs"),
    ),
    fs.writeFile(path.join(outputDir, "robots.txt"), [
      "User-agent: *",
      "Allow: /",
      "Disallow: /doctor-login/",
      "Disallow: /doctor-login",
      "Disallow: /dashboard/",
      "Disallow: /patient-communications/",
      `Sitemap: ${siteUrl}/sitemap.xml`,
      "",
    ].join("\n")),
  ];

  for (const page of pages) {
    const pageUrl = page.path ? `${siteUrl}/${page.path}/` : `${siteUrl}/`;
    const pageHtml = publicTemplate
      .replace(/__PAGE_TITLE__/g, () => escapeHtmlAttribute(page.title))
      .replace(/__PAGE_DESCRIPTION__/g, () =>
        escapeHtmlAttribute(page.description),
      )
      .replace(/__CANONICAL_URL__/g, () => escapeHtmlAttribute(pageUrl))
      .replace(/__SITE_URL__/g, () => escapeHtmlAttribute(siteUrl))
      .replace(/__PAGE_CONTENT__/g, () => page.content);
    const pageDirectory = path.join(outputDir, page.path);
    await fs.mkdir(pageDirectory, { recursive: true });
    writes.push(fs.writeFile(path.join(pageDirectory, "index.html"), pageHtml));
  }

  const publicUrls = pages.map((page) =>
    page.path ? `${siteUrl}/${page.path}/` : `${siteUrl}/`,
  );
  const sitemap = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...publicUrls.map(
      (url) => `  <url><loc>${escapeHtmlAttribute(url)}</loc></url>`,
    ),
    "</urlset>",
    "",
  ].join("\n");
  writes.push(fs.writeFile(path.join(outputDir, "sitemap.xml"), sitemap));
  writes.push(
    fs.writeFile(path.join(outputDir, "doctor-login", "index.html"), portalHtml),
  );

  await Promise.all(writes);

  console.log(`Doctor panel built in ${outputDir}`);
}

build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
