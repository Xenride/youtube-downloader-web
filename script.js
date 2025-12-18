/* ================================
   Helpers: YouTube ID + URLs
================================ */
const input = document.getElementById("ytLink");
const btn = document.getElementById("btn");
const results = document.getElementById("results");

function getYouTubeId(url) {
  try {
    const u = new URL(String(url).trim());

    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.replace("/", "").slice(0, 11);
      return id || null;
    }

    const v = u.searchParams.get("v");
    if (v) return v.slice(0, 11);

    const shortsMatch = u.pathname.match(/\/shorts\/([a-zA-Z0-9_-]{11})/);
    if (shortsMatch) return shortsMatch[1];

    const embedMatch = u.pathname.match(/\/embed\/([a-zA-Z0-9_-]{11})/);
    if (embedMatch) return embedMatch[1];

    return null;
  } catch {
    return null;
  }
}

function thumbUrl(videoId, file) {
  return `https://img.youtube.com/vi/${videoId}/${file}`;
}

function renderError(msg) {
  if (!results) return;
  results.innerHTML = `<div class="error">${msg}</div>`;
}

/* ================================
   Thumbnails UI
================================ */
function createThumbCard(videoId, t) {
  const card = document.createElement("article");
  card.className = "result-card";

  card.innerHTML = `
    <div class="result-head">
      <h3 class="result-title">${t.label}</h3>
      <div class="result-meta">${t.size}</div>
    </div>

    <img class="thumb" alt="YouTube thumbnail ${t.label}" loading="lazy" />

    <div class="actions">
      <a class="action primary" target="_blank" rel="noreferrer">Open</a>
      <a class="action">Download</a>
    </div>

    <p class="note">
      If a size doesn’t exist (common on Max), it will auto-fallback to the next best.
    </p>
  `;

  const img = card.querySelector(".thumb");
  const open = card.querySelector(".action.primary");
  const download = card.querySelectorAll(".action")[1];

  const fallbackFiles = [
    t.file,
    "sddefault.jpg",
    "hqdefault.jpg",
    "mqdefault.jpg",
    "default.jpg",
  ];

  let i = 0;

  const setSource = () => {
    const file = fallbackFiles[i];
    const src = thumbUrl(videoId, file);

    img.src = src;
    open.href = src;
    download.href = src;
    download.setAttribute("download", `youtube-thumbnail-${videoId}-${file}`);
  };

  img.onerror = () => {
    i++;
    if (i < fallbackFiles.length) setSource();
  };

  setSource();
  return card;
}

function runThumbs() {
  const link = input?.value || "";
  const videoId = getYouTubeId(link);

  if (!videoId) {
    renderError("Invalid link. Paste a valid YouTube URL (watch, youtu.be, shorts).");
    return;
  }

  const thumbs = [
    { label: "Medium", size: "320×180", file: "mqdefault.jpg" },
    { label: "High", size: "480×360", file: "hqdefault.jpg" },
    { label: "SD", size: "640×480", file: "sddefault.jpg" },
    { label: "Max", size: "1280×720", file: "maxresdefault.jpg" },
  ];

  if (results) {
    results.innerHTML = "";
    thumbs.forEach((t) => results.appendChild(createThumbCard(videoId, t)));
  }
}

btn?.addEventListener("click", runThumbs);
input?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") runThumbs();
});

/* ================================
   Theme toggle (dark/light)
================================ */
const themeToggle = document.getElementById("themeToggle");
const themeIcon = document.getElementById("themeIcon");

function setTheme(mode) {
  document.documentElement.setAttribute("data-theme", mode);
  localStorage.setItem("theme", mode);
  if (themeIcon) themeIcon.textContent = mode === "dark" ? "🌙" : "☀️";
}

(function initTheme() {
  const saved = localStorage.getItem("theme");
  if (saved) {
    setTheme(saved);
  } else {
    setTheme("dark");
  }
})();

themeToggle?.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  setTheme(current === "dark" ? "light" : "dark");
});

/* ================================
   Reveal on scroll (timeline cards)
================================ */
function initReveal() {
  const cards = document.querySelectorAll(".t-card");
  if (!cards.length) return;

  cards.forEach((el) => el.classList.add("reveal"));

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.18 }
  );

  cards.forEach((el) => io.observe(el));
}

initReveal();

/* ================================
   Back to top
================================ */
const backToTop = document.getElementById("backToTop");

function toggleBackToTop() {
  if (!backToTop) return;
  const show = window.scrollY > 500;
  backToTop.classList.toggle("show", show);
}

window.addEventListener("scroll", toggleBackToTop);
toggleBackToTop();

backToTop?.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
});

/* ================================
   MP3 download (uses server endpoint)
================================ */
async function downloadMp3(videoId) {
  try {
    const resp = await fetch('/api/download-mp3', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoId })
    });

    if (!resp.ok) {
      const err = await resp.json();
      alert('Error: ' + (err.error || 'Download failed'));
      return;
    }

    const blob = await resp.blob();
    const filename = resp.headers.get('x-filename') || 'audio.mp3';
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (e) {
    console.error(e);
    alert('Request failed');
  }
}

/* Use the helper getYouTubeId() to accept either full URL or raw ID */
const downloadBtn = document.getElementById('downloadBtn');
if (downloadBtn) {
  downloadBtn.addEventListener('click', () => {
    const raw = (document.getElementById('videoIdInput') || {}).value || '';
    const id = getYouTubeId(raw) || raw.trim();
    if (!id) {
      alert('Please paste a YouTube URL or video ID.');
      return;
    }
    downloadMp3(id);
  });
}
