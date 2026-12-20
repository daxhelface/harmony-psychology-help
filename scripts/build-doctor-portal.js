const fs = require("node:fs/promises");
const path = require("node:path");
const countryData = require("i18n-iso-countries");
countryData.registerLocale(require("i18n-iso-countries/langs/en.json"));

const root = path.resolve(process.cwd());
const output = path.join(root, "dist-doctor");

function readEnvFile(contents) {
  const values = {};
  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*(EXPO_PUBLIC_SUPABASE_[A-Z_]+)\s*=\s*(.*?)\s*$/);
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
    envFile = readEnvFile(await fs.readFile(path.join(root, ".env"), "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const supabaseUrl =
    process.env.EXPO_PUBLIC_SUPABASE_URL || envFile.EXPO_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey =
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
    envFile.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      "Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env before building the doctor portal.",
    );
  }

  const portalHtml = (await fs.readFile(path.join(root, "doctor-chat-panel.html"), "utf8"))
    .replace("__SUPABASE_URL__", escapeHtmlAttribute(supabaseUrl))
    .replace("__SUPABASE_ANON_KEY__", escapeHtmlAttribute(supabaseAnonKey))
    .replace(
      "__COUNTRY_OPTIONS__",
      Object.entries(countryData.getNames("en", { select: "official" }))
        .filter(([code]) => code.length === 2)
        .sort((left, right) => left[1].localeCompare(right[1]))
        .map(
          ([code, name]) =>
            `<option value="${escapeHtmlAttribute(code)}">${getCountryFlag(code)} ${escapeHtmlAttribute(name)}</option>`,
        )
        .join("\n        "),
    );
  await fs.mkdir(path.join(output, "assets", "images"), { recursive: true });
  await fs.mkdir(path.join(output, "utils"), { recursive: true });
  await Promise.all([
    fs.writeFile(path.join(output, "index.html"), portalHtml),
    fs.copyFile(
      path.join(root, "doctor-portal.js"),
      path.join(output, "doctor-portal.js"),
    ),
    fs.copyFile(
      path.join(root, "assets", "images", "icon.png"),
      path.join(output, "assets", "images", "icon.png"),
    ),
    fs.copyFile(
      path.join(root, "utils", "chat-crypto.mjs"),
      path.join(output, "utils", "chat-crypto.mjs"),
    ),
  ]);
  console.log("Doctor portal built in dist-doctor.");
}

build().catch((error) => {
  console.error("Could not build doctor portal:", error);
  process.exitCode = 1;
});
