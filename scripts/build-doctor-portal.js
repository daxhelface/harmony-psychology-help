const fs = require("node:fs/promises");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const output = path.join(root, "dist-doctor");

async function build() {
  await fs.mkdir(path.join(output, "assets", "images"), { recursive: true });
  await Promise.all([
    fs.copyFile(
      path.join(root, "doctor-chat-panel.html"),
      path.join(output, "index.html"),
    ),
    fs.copyFile(
      path.join(root, "assets", "images", "icon.png"),
      path.join(output, "assets", "images", "icon.png"),
    ),
  ]);
  console.log("Doctor portal built in dist-doctor.");
}

build().catch((error) => {
  console.error("Could not build doctor portal:", error);
  process.exitCode = 1;
});
