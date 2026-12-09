"use strict";

const gallery = document.querySelector(".gallery");
const galleryControls = gallery.querySelector(".gallery-controls");
const heroArt = document.querySelector(".hero-art");
const slides = [
  { title: "Sintel", year: 2010, image: heroArt.querySelector("img") },
  { title: "Big Buck Bunny", year: 2008, source: "./assets/big-buck-bunny.webp" },
  { title: "Tears of Steel", year: 2012, source: "./assets/tears-of-steel.webp" },
];
let displayedSlide = 0;
let requestedSlide = 0;

async function showSlide(step) {
  requestedSlide = (requestedSlide + step + slides.length) % slides.length;
  const index = requestedSlide;
  const slide = slides[index];
  if (!slide.image) {
    slide.image = new Image();
    slide.image.className = "hero-frame";
    slide.image.alt = "";
    slide.image.src = slide.source;
  }

  try {
    await slide.image.decode();
  } catch {
    if (requestedSlide === index) requestedSlide = displayedSlide;
    return;
  }

  if (requestedSlide !== index || displayedSlide === index) return;
  if (!slide.image.isConnected) heroArt.append(slide.image);
  requestAnimationFrame(() => {
    if (requestedSlide !== index || displayedSlide === index) return;
    slides[displayedSlide].image.classList.remove("is-current");
    slide.image.classList.add("is-current");
    displayedSlide = index;
    gallery.querySelector(".gallery-title").textContent = slide.title;
    gallery.querySelector(".gallery-credit").textContent = slide.year + " · Blender Foundation";
  });
}

for (const button of galleryControls.querySelectorAll("button")) {
  button.addEventListener("click", () => showSlide(Number(button.dataset.galleryStep)));
}
galleryControls.hidden = false;

const devices = new Map(
  Array.from(document.querySelectorAll("[data-device]"), (card) => [card.dataset.device, card]),
);
const downloadStatus = document.querySelector(".download-status");
const retryDownloads = document.querySelector("[data-retry-downloads]");
const checksums = document.querySelector(".checksums");
const sizeFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const repositoryReleases = "https://github.com/keekflix/keekflix.github.io/releases/download/";

function suggestedDevice(userAgent) {
  if (/\bAFT\w+\b|Fire\s?TV/i.test(userAgent)) return "fire-tv";
  if (/Tizen|webOS|Web0S|Vega\s?OS/i.test(userAgent)) return null;
  if (/Android TV|Google\s?TV|BRAVIA|SHIELD Android/i.test(userAgent)) return "android-tv";
  if (/Android/i.test(userAgent)) return "android";
  return null;
}

function readReleases(catalog) {
  if (!Array.isArray(catalog?.releases) || catalog.releases.length > devices.size) {
    throw new Error("Invalid download catalog");
  }
  const releases = new Map();
  for (const release of catalog.releases) {
    const { target, version, bytes, sha256, url } = release;
    if (
      !devices.has(target) || releases.has(target) ||
      typeof version !== "string" || !/^[0-9][\w.-]{0,63}$/.test(version) ||
      !Number.isSafeInteger(bytes) || bytes <= 0 || bytes > 512 * 1024 * 1024 ||
      typeof sha256 !== "string" || !/^[a-f0-9]{64}$/.test(sha256)
    ) {
      throw new Error("Invalid APK metadata");
    }
    const assetPath = "v" + version + "/keekflix-" + target + ".apk";
    if (url !== repositoryReleases + assetPath && url !== "./app-downloads/" + assetPath) {
      throw new Error("Invalid APK link");
    }
    releases.set(target, release);
  }
  return releases;
}

function displayReleases(releases) {
  const suggested = suggestedDevice(navigator.userAgent);
  const hashes = document.createDocumentFragment();
  for (const [target, card] of devices) {
    const release = releases.get(target);
    const metadata = card.querySelector(".device-release");
    if (!release) {
      metadata.textContent = "APK ainda indisponível.";
      continue;
    }

    const link = card.querySelector(".button-download");
    link.href = release.url;
    if (release.url.startsWith("./")) link.download = "keekflix-" + target + ".apk";
    link.hidden = false;
    metadata.textContent = "v" + release.version + " · " + sizeFormat.format(release.bytes / 1_000_000) + " MB";
    card.querySelector(".device-suggestion").hidden = target !== suggested;

    const name = document.createElement("dt");
    name.textContent = card.querySelector("h3").textContent;
    const hash = document.createElement("dd");
    hash.textContent = release.sha256;
    hashes.append(name, hash);
  }
  checksums.querySelector("dl").replaceChildren(hashes);
  checksums.hidden = releases.size === 0;
}

async function loadDownloads() {
  retryDownloads.hidden = true;
  downloadStatus.textContent = "Consultando versões disponíveis…";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch("./downloads.json", {
      cache: "no-cache",
      credentials: "omit",
      signal: controller.signal,
    });
    if (!response.ok) throw new Error("Unavailable download catalog");
    displayReleases(readReleases(await response.json()));
    downloadStatus.textContent = "";
  } catch {
    downloadStatus.textContent = "Não foi possível consultar os downloads.";
    retryDownloads.hidden = false;
  } finally {
    clearTimeout(timeout);
  }
}

retryDownloads.addEventListener("click", loadDownloads);
void loadDownloads();
