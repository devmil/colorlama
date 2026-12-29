"use strict";
// Language: the last choice, then the browser's.
const root = document.documentElement;
let release = null;
// tools/release.py puts a mark of the films here, so that no browser shows an old one it has kept.
const films = "?b8dec1f1";

function speak(language) {
  root.lang = language;
  for (const button of document.querySelectorAll("[data-language]"))
    button.setAttribute("aria-pressed", String(button.dataset.language === language));
  // Each language has its own film, on the first page only. Nothing is loaded before somebody presses play.
  const film = document.getElementById("trailer");
  const address = `trailer-${language}.mp4${films}`;
  if (film && film.getAttribute("src") !== address) film.src = address;
  show();
}

function stored() {
  try { return localStorage.getItem("preferred-language"); } catch { return null; }
}

for (const button of document.querySelectorAll("[data-language]"))
  button.addEventListener("click", () => {
    try { localStorage.setItem("preferred-language", button.dataset.language); } catch { /* only for this visit */ }
    speak(button.dataset.language);
  });

function ownSystem() {
  const agent = navigator.userAgent;
  if (/Android/.test(agent)) return "android";
  if (/iPhone|iPad/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Windows/.test(agent)) return "windows";
  if (/Macintosh/.test(agent)) return "macos";
  return /Linux/.test(agent) ? "linux" : "";
}

// Without the list every link still leads to the page with all releases.
function show() {
  const german = root.lang === "de";
  const button = document.getElementById("mine");
  for (const item of document.querySelectorAll("[data-app]"))
    item.classList.toggle("own", item.dataset.app === ownSystem());
  if (!release) return;
  const size = (bytes) => `${Math.round(bytes / 1e6)} MB`;
  const version = document.getElementById("version");
  if (version) version.textContent = `Version ${release.version}`;
  for (const item of document.querySelectorAll("[data-app]")) {
    const app = release.apps[item.dataset.app];
    if (!app || !app.url.startsWith("https://")) continue;
    item.querySelector("a").href = app.url;
    item.querySelector("small").textContent = size(app.bytes);
  }
  const rest = release.packs[ownSystem() === "android" ? "mobile" : "pc"].reduce((sum, pack) => sum + pack.bytes, 0);
  for (const place of document.querySelectorAll(".rest"))
    place.textContent = ` (${size(rest)})`;
  // Apple hands out this one, so it is not in the list. The button leads to the explanation.
  if (button && ownSystem() === "ios")
    button.textContent = german ? "Für iPhone und iPad" : "For iPhone and iPad";
  const own = release.apps[ownSystem()];
  if (button && own && own.url.startsWith("https://")) {
    const names = { windows: "Windows", android: "Android", macos: "macOS", linux: "Linux" };
    button.href = own.url;
    button.textContent = german ? `Für ${names[ownSystem()]} laden` : `Download for ${names[ownSystem()]}`;
  }
}

speak(["en", "de"].includes(stored()) ? stored() : (navigator.language || "en").startsWith("de") ? "de" : "en");
fetch("releases.json").then((answer) => answer.ok ? answer.json() : Promise.reject(new Error(answer.statusText)))
  .then((list) => { release = JSON.parse(list.content); show(); })
  .catch(() => { /* the links in the page remain */ });

// Places are grey until somebody sees them.
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
if (!calm && "IntersectionObserver" in window) {
  const watch = new IntersectionObserver((seen) => {
    for (const place of seen)
      if (place.isIntersecting) { place.target.classList.remove("sleeps"); watch.unobserve(place.target); }
  }, { threshold: 0.45 });
  for (const place of document.querySelectorAll(".wakes")) { place.classList.add("sleeps"); watch.observe(place); }
}

// The title picture is painted: first by itself, along the way of the llamas, then by whoever wipes over it.
const scene = document.getElementById("scene");
if (scene && !calm) paint(scene);

function paint(scene) {
  const picture = scene.querySelector("img");
  const canvas = scene.querySelector("canvas");
  const pen = canvas.getContext("2d");
  const cover = document.createElement("canvas");  // Opaque where there is colour.
  const wet = cover.getContext("2d");
  let wide = 0, high = 0, dirty = false, last = null;

  // Where the picture lies in its frame, as object-fit: cover puts it there.
  function place() {
    const scale = Math.max(wide / picture.naturalWidth, high / picture.naturalHeight);
    const w = picture.naturalWidth * scale, h = picture.naturalHeight * scale;
    const [x, y] = getComputedStyle(picture).objectPosition.split(" ").map((part) => parseFloat(part) / 100);
    return { x: (wide - w) * x, y: (high - h) * y, w, h };
  }

  function draw() {
    dirty = false;
    const at = place();
    pen.globalCompositeOperation = "source-over";
    pen.clearRect(0, 0, wide, high);
    pen.drawImage(cover, 0, 0);
    pen.globalCompositeOperation = "source-in";
    pen.drawImage(picture, at.x, at.y, at.w, at.h);
  }

  function splat(x, y, size) {
    wet.beginPath();
    const turn = Math.random() * 6;
    for (let step = 0; step <= 24; step++) {
      const angle = step / 24 * Math.PI * 2;
      const reach = size * (1 + 0.12 * Math.sin(angle * 3 + turn) + 0.09 * Math.sin(angle * 7 + turn * 2));
      wet.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
    }
    wet.fill();
    for (let drop = 0; drop < 2; drop++) {
      const angle = Math.random() * 6.3, away = size * (1.15 + Math.random() * 0.6);
      wet.beginPath();
      wet.arc(x + Math.cos(angle) * away, y + Math.sin(angle) * away, size * (0.05 + Math.random() * 0.12), 0, 6.3);
      wet.fill();
    }
    if (!dirty) { dirty = true; requestAnimationFrame(draw); }
  }

  function resize() {
    const kept = document.createElement("canvas");
    kept.width = Math.max(cover.width, 1);
    kept.height = Math.max(cover.height, 1);
    kept.getContext("2d").drawImage(cover, 0, 0);
    const sharp = Math.min(devicePixelRatio || 1, 2);
    wide = canvas.width = cover.width = Math.round(scene.clientWidth * sharp);
    high = canvas.height = cover.height = Math.round(scene.clientHeight * sharp);
    wet.drawImage(kept, 0, 0, wide, high);
    draw();
  }

  function start() {
    scene.classList.add("paints");
    resize();
    addEventListener("resize", resize);
    // In parts of the picture: the roller begins, and the wave runs over everybody to the right.
    const way = [[.06, .9, .07], [.15, .8, .1], [.2, .62, .12], [.24, .42, .13], [.33, .5, .17], [.36, .33, .1], [.46, .62, .18], [.5, .4, .12], [.6, .62, .17], [.67, .4, .13], [.73, .6, .16], [.8, .42, .12], [.85, .62, .14]];
    const begin = performance.now() + 350;
    let done = 0;
    requestAnimationFrame(function run(now) {
      const at = place();
      const until = (now - begin) / 1500 * way.length;
      for (; done < until && done < way.length; done++)
        for (let part = 0; part < 3; part++) {
          const [x, y, size] = way[done], [fx, fy] = way[Math.max(done - 1, 0)], share = (part + 1) / 3;
          splat(at.x + (fx + (x - fx) * share) * at.w, at.y + (fy + (y - fy) * share) * at.h, size * at.w * .62);
        }
      if (done < way.length) requestAnimationFrame(run); else scene.parentElement.classList.add("waits");
    });
    scene.addEventListener("pointermove", (event) => {
      const frame = scene.getBoundingClientRect(), sharp = wide / frame.width;
      const x = (event.clientX - frame.left) * sharp, y = (event.clientY - frame.top) * sharp, size = Math.max(wide * .028, 30 * sharp);
      const steps = last && event.timeStamp - last.time < 200 ? Math.min(Math.ceil(Math.hypot(x - last.x, y - last.y) / (size * .6)), 30) : 1;
      for (let step = 1; step <= steps; step++)
        splat(steps > 1 ? last.x + (x - last.x) * step / steps : x, steps > 1 ? last.y + (y - last.y) * step / steps : y, size * (.85 + Math.random() * .3));
      last = { x, y, time: event.timeStamp };
      scene.parentElement.classList.remove("waits");
    });
  }

  if (picture.complete && picture.naturalWidth) start(); else picture.addEventListener("load", start, { once: true });
}
