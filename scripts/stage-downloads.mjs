import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { copyFile, cp, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const source = resolve(process.argv[2] ?? join(root, "../torflix/apps/web/public/app-downloads"));
const preview = join(root, ".preview");
const targets = ["android", "android-tv", "fire-tv"];
const github = "https://github.com/keekflix/keekflix.github.io/releases/download/";

async function verifyApk(file, release) {
  const info = await stat(file);
  if (!info.isFile() || info.size !== release.bytes) {
    throw new Error("APK size mismatch for " + release.target);
  }

  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  if (hash.digest("hex") !== release.sha256) {
    throw new Error("APK hash mismatch for " + release.target);
  }
}

async function stage() {
  const manifest = JSON.parse(await readFile(join(source, "manifest.json"), "utf8"));
  if (manifest.version !== 1 || manifest.channel !== "preview" ||
      !Array.isArray(manifest.releases) || manifest.releases.length !== targets.length) {
    throw new Error("Expected the Keekflix APK preview manifest with all three targets");
  }

  const releases = targets.map((target) => {
    const release = manifest.releases.find((item) => item.target === target);
    if (
      !release || typeof release.version !== "string" || !/^[0-9][\w.-]{0,63}$/.test(release.version) ||
      !Number.isSafeInteger(release.bytes) || release.bytes <= 0 || release.bytes > 512 * 1024 * 1024 ||
      typeof release.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(release.sha256) ||
      release.downloadPath !== "/app-downloads/" + target + "-" + release.sha256 + ".apk"
    ) {
      throw new Error("Invalid APK manifest entry for " + target);
    }
    return release;
  });

  const staged = await Promise.all(releases.map(async (release) => {
    const { target, version, bytes, sha256, downloadPath } = release;
    const file = basename(downloadPath);
    const input = join(source, file);
    await verifyApk(input, release);

    const folder = join(preview, "app-downloads", "v" + version);
    const asset = "keekflix-" + target + ".apk";
    const output = join(folder, asset);
    const temporary = output + "." + process.pid + ".tmp";
    await mkdir(folder, { recursive: true });
    try {
      await copyFile(input, temporary);
      await verifyApk(temporary, release);
      await rename(temporary, output);
    } finally {
      await rm(temporary, { force: true });
    }

    return { target, version, bytes, sha256, assetPath: "v" + version + "/" + asset };
  }));

  await Promise.all([
    copyFile(join(root, "index.html"), join(preview, "index.html")),
    cp(join(root, "assets"), join(preview, "assets"), { recursive: true }),
  ]);

  const catalog = (base) => ({
    releases: staged.map(({ assetPath, ...release }) => ({ ...release, url: base + assetPath })),
  });
  await Promise.all([
    writeFile(join(preview, "downloads.json"), JSON.stringify(catalog("./app-downloads/"), null, 2) + "\n"),
    writeFile(join(preview, "github-downloads.json"), JSON.stringify(catalog(github), null, 2) + "\n"),
  ]);

  for (const { target, version, bytes } of staged) {
    console.log(target + " v" + version + " (" + bytes + " bytes, SHA-256 verified)");
  }
  console.log("Preview with APKs: python -m http.server 8000 --bind 127.0.0.1 --directory .preview");
}

try {
  await stage();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
