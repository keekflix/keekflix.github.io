"use strict";

const galleryTitle = document.querySelector(".gallery-title");
const galleryCredit = document.querySelector(".gallery-credit");
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const heroArt = document.querySelector(".hero-art");
const slides = [
  { title: "Sintel", year: 2010, image: heroArt.querySelector("img") },
  { title: "Big Buck Bunny", year: 2008, source: "./assets/big-buck-bunny.webp" },
  { title: "Tears of Steel", year: 2012, source: "./assets/tears-of-steel.webp" },
];
let displayedSlide = 0;
let nextSlide = 1;
let rotationTimer;

function canRotate() {
  return !motionPreference.matches && !document.hidden;
}

async function advanceSlide(timer) {
  const index = nextSlide;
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
    if (timer === rotationTimer) nextSlide = (index + 1) % slides.length;
    return;
  }

  if (timer !== rotationTimer || !canRotate()) return;
  if (!slide.image.isConnected) heroArt.append(slide.image);
  await new Promise((resolve) => requestAnimationFrame(resolve));
  if (timer !== rotationTimer || !canRotate()) return;

  slides[displayedSlide].image.classList.remove("is-current");
  slide.image.classList.add("is-current");
  displayedSlide = index;
  nextSlide = (index + 1) % slides.length;
  galleryTitle.textContent = slide.title;
  galleryCredit.textContent = slide.year + " · Blender Foundation";
}

function scheduleRotation() {
  clearTimeout(rotationTimer);
  rotationTimer = undefined;
  if (!canRotate()) return;
  const timer = setTimeout(async () => {
    await advanceSlide(timer);
    if (timer === rotationTimer) scheduleRotation();
  }, 7000);
  rotationTimer = timer;
}

document.addEventListener("visibilitychange", scheduleRotation);
motionPreference.addEventListener?.("change", scheduleRotation);
scheduleRotation();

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

async function countVisit() {
  const total = document.querySelector("[data-visit-total]");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch("https://countapi.mileshilliard.com/api/v1/hit/keekflix-github-io-visits", {
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: controller.signal,
    });
    if (!response.ok) return;
    const { value } = await response.json();
    if (!Number.isSafeInteger(value) || value < 1) return;
    total.textContent = new Intl.NumberFormat("pt-BR").format(value);
    total.removeAttribute("title");
  } catch {
    // A failed request leaves the shared total unavailable.
  } finally {
    clearTimeout(timeout);
  }
}

if (window.location.hostname === "keekflix.github.io") void countVisit();
