const MOTION_ART = {
  float: `<defs><linearGradient id="motionFloat" x2="1" y2="1"><stop stop-color="#7dd3fc"/><stop offset="1" stop-color="#6366f1"/></linearGradient></defs>
    <ellipse cx="32" cy="47" rx="18" ry="4" fill="#818cf8" opacity=".16"/>
    <path d="M8 32V20m-4 4 4-4 4 4M56 32V20m-4 4 4-4 4 4" stroke="#38bdf8" stroke-width="2" opacity=".65"/>
    <g class="motion-anim motion-lift"><path d="m32 9 17 10v17L32 46 15 36V19Z" fill="url(#motionFloat)"/>
    <path d="m15 19 17 10 17-10M32 29v17" stroke="#e0f2fe" stroke-width="1.5" opacity=".75"/>
    <path d="m24 16 8-4 8 4-8 5Z" fill="#fff" opacity=".45"/></g>`,
  pulse: `<defs><radialGradient id="motionPulse" cx=".35" cy=".3"><stop stop-color="#ffe4f0"/><stop offset=".55" stop-color="#fb7185"/><stop offset="1" stop-color="#a855f7"/></radialGradient></defs>
    <g class="motion-anim motion-breathe"><circle cx="32" cy="28" r="23" fill="#f472b6" opacity=".1"/>
    <circle cx="32" cy="28" r="20" stroke="#f472b6" stroke-width="1.5" stroke-dasharray="3 5" opacity=".6"/>
    <circle cx="32" cy="28" r="15" fill="url(#motionPulse)"/>
    <path d="M23 23c1-4 4-6 8-6" stroke="#fff" stroke-width="2.5" opacity=".7"/>
    <path d="M20 29h6l3-5 5 10 3-5h7" stroke="#fff" stroke-width="1.8" opacity=".9"/></g>`,
  sweep: `<defs><linearGradient id="motionSweep" x2="1" y2="1"><stop stop-color="#38bdf8"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient><clipPath id="motionSweepClip"><rect x="12" y="12" width="40" height="34" rx="8"/></clipPath></defs>
    <rect x="8" y="16" width="40" height="34" rx="8" fill="#818cf8" opacity=".13"/>
    <rect x="12" y="12" width="40" height="34" rx="8" fill="url(#motionSweep)"/>
    <path d="M19 36h14M19 40h8" stroke="#e0f2fe" stroke-width="2" opacity=".65"/>
    <g clip-path="url(#motionSweepClip)"><path class="motion-anim motion-shine" d="m29 9 10 0-13 40H16Z" fill="#fff" opacity=".65"/></g>
    <path d="m51 3 2.3 6.7L60 12l-6.7 2.3L51 21l-2.3-6.7L42 12l6.7-2.3Z" fill="#fcd34d"/>`,
  sway: `<defs><linearGradient id="motionSway" x2="1" y2="1"><stop stop-color="#fde68a"/><stop offset="1" stop-color="#f59e0b"/></linearGradient></defs>
    <path d="M7 24c-2 8 1 16 8 21m-1-7 1 7-7-1M57 24c2 8-1 16-8 21m1-7-1 7 7-1" stroke="#f59e0b" stroke-width="1.8" opacity=".55"/>
    <g class="motion-anim motion-swing"><circle cx="32" cy="9" r="3" fill="#fbbf24"/>
    <path d="M18 29c0-9 5-15 14-15s14 6 14 15v5l4 6H14l4-6Z" fill="url(#motionSway)"/>
    <path d="M24 28c0-5 2-8 6-9" stroke="#fff7d6" stroke-width="2.5"/>
    <path d="M27 44a5 5 0 0 0 10 0" fill="#d97706"/>
    <path d="M15 40h34" stroke="#b45309" stroke-width="1.5" opacity=".5"/></g>`,
  bounce: `<defs><radialGradient id="motionBounce" cx=".3" cy=".25"><stop stop-color="#dbeafe"/><stop offset=".5" stop-color="#818cf8"/><stop offset="1" stop-color="#7c3aed"/></radialGradient></defs>
    <ellipse cx="33" cy="47" rx="18" ry="4" fill="#8b5cf6" opacity=".16"/>
    <path d="M12 41c0-19 6-28 14-29" stroke="#a78bfa" stroke-width="1.8" stroke-dasharray="3 4" fill="none"/>
    <path d="m21 9 6 2-3 6M46 20v7m5-3v8" stroke="#a78bfa" stroke-width="2"/>
    <g class="motion-anim motion-ball"><circle cx="34" cy="31" r="14" fill="url(#motionBounce)"/>
    <path d="M25 28c1-4 3-6 7-6" stroke="#eef2ff" stroke-width="2.5" opacity=".8"/></g>`,
  spin: `<defs><linearGradient id="motionSpin" x2="1" y2="1"><stop stop-color="#5eead4"/><stop offset="1" stop-color="#3b82f6"/></linearGradient></defs>
    <circle cx="32" cy="28" r="23" fill="#38bdf8" opacity=".07"/>
    <g class="motion-anim motion-turn"><path d="M12 23a21 21 0 0 1 37-9M52 33a21 21 0 0 1-37 9" stroke="url(#motionSpin)" stroke-width="3.5" fill="none"/>
    <path d="m42 13 9 3-1-10M22 43l-9-3 1 10" stroke="#2dd4bf" stroke-width="3" fill="none"/>
    <path d="m32 15 11 13-11 13-11-13Z" fill="url(#motionSpin)"/>
    <path d="m32 15 0 26 11-13Z" fill="#2563eb" opacity=".4"/></g>`,
  ripple: `<defs><linearGradient id="motionRipple" x2="1" y2="1"><stop stop-color="#a5f3fc"/><stop offset="1" stop-color="#0ea5e9"/></linearGradient></defs>
    <ellipse class="motion-anim motion-wave" cx="32" cy="41" rx="25" ry="10" fill="#38bdf8" fill-opacity=".08" stroke="#38bdf8" stroke-opacity=".55" stroke-width="1.5"/>
    <ellipse class="motion-anim motion-wave motion-wave-late" cx="32" cy="41" rx="16" ry="6" fill="none" stroke="#0ea5e9" stroke-opacity=".7" stroke-width="1.5"/>
    <path d="M32 5c-4 6-12 13-12 20a12 12 0 0 0 24 0C44 18 36 11 32 5Z" fill="url(#motionRipple)"/>
    <path d="M25 25c0 4 2 6 5 7" stroke="#ecfeff" stroke-width="2.5" stroke-linecap="round"/>`,
  flip: `<defs><linearGradient id="motionFlip" x2="1"><stop stop-color="#22d3ee"/><stop offset="1" stop-color="#6366f1"/></linearGradient></defs>
    <path d="M8 28c3-11 11-18 22-19m26 19c-3 11-11 18-22 19" stroke="#818cf8" stroke-width="2" stroke-dasharray="3 4" opacity=".65"/>
    <g class="motion-anim motion-flip"><rect x="18" y="10" width="28" height="36" rx="8" fill="url(#motionFlip)"/><path d="m26 28 5 5 9-11" stroke="#eff6ff" stroke-width="3"/></g>`,
  shake: `<defs><linearGradient id="motionShake" x2="1" y2="1"><stop stop-color="#fde68a"/><stop offset="1" stop-color="#f97316"/></linearGradient></defs>
    <path d="M9 17 5 13m50 4 4-4M7 31H2m60 0h-5" stroke="#fb923c" stroke-width="2" opacity=".65"/>
    <g class="motion-anim motion-jitter"><path d="M18 35c2-4 4-8 4-14a10 10 0 0 1 20 0c0 6 2 10 4 14Z" fill="url(#motionShake)"/><path d="M27 40h10a5 5 0 0 1-10 0Z" fill="#ea580c"/><circle cx="32" cy="12" r="2" fill="#fff7ed"/></g>`,
  zoom: `<defs><radialGradient id="motionZoom"><stop stop-color="#f0abfc"/><stop offset="1" stop-color="#7c3aed"/></radialGradient></defs>
    <circle cx="29" cy="25" r="19" fill="#a855f7" opacity=".1"/><g class="motion-anim motion-focus"><circle cx="29" cy="25" r="14" fill="url(#motionZoom)"/><circle cx="29" cy="25" r="7" fill="none" stroke="#faf5ff" stroke-width="2"/><path d="m39 35 12 12" stroke="#c4b5fd" stroke-width="5"/></g>`,
  slide: `<defs><linearGradient id="motionSlide" x2="1"><stop stop-color="#34d399"/><stop offset="1" stop-color="#0ea5e9"/></linearGradient></defs>
    <path d="M4 18h15M1 28h12M6 38h13" stroke="#2dd4bf" stroke-width="2" opacity=".55"/><g class="motion-anim motion-glide"><path d="m18 28 22-17 15 17-15 17Z" fill="url(#motionSlide)"/><path d="M18 28h25M35 19l8 9-8 9" stroke="#ecfeff" stroke-width="2.5"/></g>`,
  twist: `<defs><linearGradient id="motionTwist" x2="1" y2="1"><stop stop-color="#fb7185"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient></defs>
    <circle cx="32" cy="28" r="22" stroke="#c084fc" stroke-width="1.5" stroke-dasharray="2 5" opacity=".55"/><g class="motion-anim motion-twist"><path d="M32 27C17 28 13 17 18 11c8 0 15 5 15 16 0-14 12-17 18-12 1 8-6 14-18 13 13 2 15 14 9 19-8-1-13-7-10-18-5 12-17 11-21 5 2-7 8-11 21-7Z" fill="url(#motionTwist)"/><circle cx="32" cy="28" r="4" fill="#fff"/></g>`,
  blink: `<defs><linearGradient id="motionBlink" x2="1" y2="1"><stop stop-color="#fef08a"/><stop offset="1" stop-color="#f59e0b"/></linearGradient></defs>
    <g class="motion-anim motion-flash"><path d="m32 4 4 16 16-4-11 12 12 10-17-2-3 16-4-16-17 3 12-11-13-10 18 2Z" fill="url(#motionBlink)"/><circle cx="32" cy="28" r="6" fill="#fff9c4"/></g>`,
  drift: `<defs><linearGradient id="motionDrift" x2="1" y2="1"><stop stop-color="#bfdbfe"/><stop offset="1" stop-color="#60a5fa"/></linearGradient></defs>
    <path d="M5 41c12 4 25 4 37 0m-30 7c9 2 18 1 25-1" stroke="#7dd3fc" stroke-width="2" opacity=".45"/><g class="motion-anim motion-drift"><path d="M18 36a10 10 0 0 1 5-19 13 13 0 0 1 25 4 8 8 0 1 1 0 16H20Z" fill="url(#motionDrift)"/><path d="M25 21c4-4 10-4 14-1" stroke="#eff6ff" stroke-width="2" opacity=".75"/></g>`,
  heartbeat: `<defs><linearGradient id="motionHeart" x2="1" y2="1"><stop stop-color="#fb7185"/><stop offset="1" stop-color="#e11d48"/></linearGradient></defs>
    <path d="M5 31h13l4-8 6 16 6-13 4 5h21" stroke="#fda4af" stroke-width="2" opacity=".55"/><g class="motion-anim motion-heart"><path d="M32 47 13 29C3 18 18 5 28 15l4 5 4-5c10-10 25 3 15 14Z" fill="url(#motionHeart)"/><path d="M20 18c-3 1-5 4-4 7" stroke="#ffe4e6" stroke-width="2.5" opacity=".8"/></g>`,
  still: `<defs><linearGradient id="motionStill" x2="1" y2="1"><stop stop-color="#94a3b8"/><stop offset="1" stop-color="#475569"/></linearGradient></defs>
    <rect x="9" y="6" width="46" height="44" rx="13" fill="#94a3b8" opacity=".13"/>
    <rect x="14" y="10" width="36" height="36" rx="10" fill="url(#motionStill)"/>
    <rect x="24" y="20" width="5" height="16" rx="1.5" fill="#f1f5f9"/>
    <rect x="35" y="20" width="5" height="16" rx="1.5" fill="#f1f5f9"/>
    <path d="M24 51h16" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>`
};
const EXTRA_LAYOUT_ART = {
  waterfall: '<rect x="4" y="4" width="28" height="24" rx="3"/><rect x="40" y="4" width="28" height="15" rx="3"/><rect x="4" y="34" width="28" height="10" rx="3"/><rect x="40" y="25" width="28" height="19" rx="3"/>',
  shelves: '<path d="M4 22h64M4 44h64"/><rect x="5" y="4" width="17" height="13" rx="2"/><rect x="28" y="4" width="17" height="13" rx="2"/><rect x="51" y="4" width="17" height="13" rx="2"/><rect x="5" y="27" width="17" height="12" rx="2"/><rect x="28" y="27" width="17" height="12" rx="2"/><path d="m56 28 8 6-8 6"/>',
  index: '<path d="M22 4v40M3 16h66M3 32h66"/><path d="M5 8h10m14 0h13m7 0h15M5 24h10m14 0h13m7 0h15M5 40h10m14 0h13m7 0h15" stroke-width="3"/>',
  table: '<rect x="3" y="4" width="66" height="40" rx="3"/><path d="M3 14h66M3 24h66M3 34h66M30 4v40M50 4v40"/>',
  tiles: '<rect x="4" y="4" width="18" height="17" rx="3"/><rect x="27" y="4" width="18" height="17" rx="3"/><rect x="50" y="4" width="18" height="17" rx="3"/><rect x="4" y="27" width="18" height="17" rx="3"/><rect x="27" y="27" width="18" height="17" rx="3"/><rect x="50" y="27" width="18" height="17" rx="3"/>',
  split: '<rect x="3" y="4" width="22" height="40" rx="3"/><rect x="32" y="4" width="37" height="40" rx="3"/><path d="M8 13h12M8 24h12M8 35h12M38 13h24M38 24h24M38 35h24"/>',
  text: '<path d="M5 6h22M43 6h22" stroke-width="3"/><path d="M5 16h22M5 25h18M5 34h22M5 43h15M43 16h22M43 25h18M43 34h22M43 43h15"/>'
};
function choicePreview(key, id) {
  if (key === "layout" && EXTRA_LAYOUT_ART[id]) return '<span class="layout-art" aria-hidden="true"><svg viewBox="0 0 72 48" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + EXTRA_LAYOUT_ART[id] + '</svg></span>';
  if (key === "skin") return '<span class="skin-swatch"></span>';
  if (key === "icon") return '<span class="icon-swatch"><i>A</i></span>';
  if (key === "layout" && id === "board") return '<span class="layout-art" aria-hidden="true"><svg viewBox="0 0 72 48" fill="none"><g stroke="currentColor" stroke-width="1.4"><rect x="2" y="3" width="20" height="42" rx="4"/><rect x="26" y="3" width="20" height="42" rx="4"/><rect x="50" y="3" width="20" height="42" rx="4"/></g><path d="M7 10h10m14 0h10m14 0h10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><g fill="currentColor" opacity=".3"><rect x="6" y="16" width="12" height="10" rx="2"/><rect x="6" y="29" width="12" height="10" rx="2"/><rect x="30" y="16" width="12" height="10" rx="2"/><rect x="54" y="16" width="12" height="10" rx="2"/><rect x="54" y="29" width="12" height="10" rx="2"/></g></svg></span>';
  if (key === "layout" && id === "tree") return '<span class="layout-art" aria-hidden="true"><svg viewBox="0 0 72 48" fill="none"><path d="M9 13v23h12M9 23h12" stroke="currentColor" stroke-width="1.5"/><g fill="currentColor" fill-opacity=".25" stroke="currentColor" stroke-width="1.4"><path d="M3 5h7l3 3h10v9H3Z"/><path d="M21 21h5l2 2h9v8H21ZM21 34h5l2 2h9v8H21Z"/><rect x="45" y="4" width="25" height="40" rx="4"/></g><path d="M51 12h13m-13 8h13m-13 8h13m-13 8h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span>';
  if (key === "layout" && id === "tabs") return '<span class="layout-art" aria-hidden="true"><svg viewBox="0 0 72 48" fill="none"><path d="M4 8h16m7 0h16m7 0h16" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><rect x="3" y="18" width="66" height="27" rx="4" stroke="currentColor" stroke-width="1.5"/><path d="M12 27h18m12 0h18M12 36h18m12 0h18" stroke="currentColor" stroke-width="4" opacity=".3"/></svg></span>';
  if (key === "layout" && id === "start") return '<span class="layout-art" aria-hidden="true"><svg viewBox="0 0 72 48" fill="none"><path d="M26 7h20" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><rect x="12" y="17" width="48" height="8" rx="4" stroke="currentColor" stroke-width="1.5"/><g fill="currentColor" opacity=".4"><circle cx="16" cy="37" r="5"/><circle cx="36" cy="37" r="5"/><circle cx="56" cy="37" r="5"/></g></svg></span>';
  if (key === "layout" && id === "accordion") return '<span class="layout-art" aria-hidden="true"><svg viewBox="0 0 72 48" fill="none"><g stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="66" height="26" rx="4"/><rect x="3" y="34" width="66" height="11" rx="4"/><path d="m9 9 3 3 3-3m-5 28 3 3-3 3M22 10h36M22 40h36"/></g><path d="M12 21h12m6 0h12m6 0h12" stroke="currentColor" stroke-width="6" opacity=".3"/></svg></span>';
  if (key === "layout") return '<span class="layout-swatch"><i></i><i></i><i></i><i></i><i></i><i></i></span>';
  if (key === "motion") return '<span class="motion-swatch" aria-hidden="true"><svg viewBox="0 0 64 56" fill="none" stroke-linecap="round" stroke-linejoin="round">' + MOTION_ART[id] + '</svg></span>';
  if (key === "trail") return '<span class="trail-swatch"><i></i></span>';
  if (key === "sky") return '<span class="sky-swatch"></span>';
  return '<span class="fx-dot"></span>';
}
const appearanceChoices = {};
let appearanceDensity = null;
let shortcutIconTimer = 0;
let shortcutIconPending = null;
function sendShortcutIcon() {
  clearTimeout(shortcutIconTimer);
  const skin = shortcutIconPending;
  shortcutIconPending = null;
  // keepalive lets the request finish when it is sent while the page closes.
  if (skin !== null) fetch("/__icon?skin=" + encodeURIComponent(skin), { method: "POST", keepalive: true }).catch(() => {});
}
// Previewing skins clicks through several in a row; Windows rewrites the shortcut once they settle,
// or right away when the page is closed or reloaded first.
function syncShortcutIcon(skin) {
  clearTimeout(shortcutIconTimer);
  shortcutIconPending = skin;
  shortcutIconTimer = setTimeout(sendShortcutIcon, 800);
}
function setupChoice(list, key, containerId, resolve) {
  const root = document.documentElement;
  let stored = null;
  try { stored = bookmarkStorage.getItem("bm-" + key); } catch (e) {}
  let followsSystem = key === "fx" && stored === null;
  let selectedId = null;
  const initialBase = key === "skin" && root.dataset.baseSkin;
  const cur = stored && list.some((x) => x.id === stored)
    ? stored
    : initialBase || root.dataset[key] || list[0].id;
  const container = document.getElementById(containerId);
  container.innerHTML = list.map((item) => `
    <button type="button" class="choice" data-value="${item.id}" aria-pressed="false">
      ${choicePreview(key, item.id)}<b>${item.name}</b>
    </button>`).join("");
  const apply = (id, syncShortcut = false, persist = true) => {
    const item = list.find((x) => x.id === id) || list[0];
    // Bootstrap has already painted the day/night override. Keep the manual choice underneath it.
    if (!initialBase || selectedId !== null) root.dataset[key] = resolve ? resolve(item.id) : item.id;
    selectedId = item.id;
    if (persist) {
      try { bookmarkStorage.setItem("bm-" + key, item.id); } catch (e) {}
    }
    for (const btn of container.querySelectorAll(".choice")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.value === item.id));
    }
    const summary = document.querySelector('[data-setting-summary="' + key + '"]');
    if (summary) summary.textContent = item.name;
    if (key === "skin") {
      const fav = document.getElementById("fav");
      if (fav) fav.href = "/__favicon?skin=" + encodeURIComponent(root.dataset.skin);
      document.getElementById("appearanceBtn").title = "外观 · " + item.name;
      if (syncShortcut) syncShortcutIcon(root.dataset.skin);
    }
    if (key === "fx" || key === "sky") window.dispatchEvent(new Event("bm-fx"));
  };
  // Render a usable choice without overwriting an invalid legacy value before migration.
  apply(list.some((x) => x.id === cur) ? cur : list[0].id, false, false);
  appearanceChoices[key] = {
    value: () => selectedId,
    followsSystem: () => followsSystem,
    apply: (id, persist = true, system = false) => {
      if (key === "fx") {
        followsSystem = system;
        if (system) id = matchMedia("(prefers-reduced-motion: reduce)").matches ? "off" : "on";
      }
      apply(id, key === "skin", persist);
    }
  };
  if (key === "fx") {
    matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (event) => {
      if (followsSystem) apply(event.matches ? "off" : "on", false, false);
    });
  }
  container.addEventListener("click", (event) => {
    const btn = event.target.closest(".choice");
    if (!btn) return;
    const previous = root.dataset[key];
    appearanceChoices[key].apply(btn.dataset.value);
    if (key === "layout" && previous !== root.dataset.layout &&
        [previous, root.dataset.layout].some(id => ["board", "tree", "tabs", "start", "accordion", ...EXTRA_LAYOUTS].includes(id))) render();
  });
}

const appearanceBtn = document.getElementById("appearanceBtn");
const appearanceMenu = document.getElementById("appearanceMenu");
const appearancePanel = document.getElementById("appearancePanel");
const appearanceCategories = document.getElementById("appearanceCategories");
const appearanceBack = document.getElementById("appearanceBack");
let appearanceSection = null;
let loadAppearancePresets;
let appearanceHoverTimer = null;

function cancelAppearanceHover() {
  clearTimeout(appearanceHoverTimer);
  appearanceHoverTimer = null;
}

function deferAppearanceSection(key) {
  cancelAppearanceHover();
  appearanceHoverTimer = setTimeout(() => {
    appearanceHoverTimer = null;
    if (!appearanceMenu.hidden && !matchMedia("(max-width: 1000px)").matches) {
      showAppearanceSection(key, false);
    }
  }, 300);
}

function showAppearanceSection(key, focusTarget = true) {
  cancelAppearanceHover();
  const previous = appearanceSection;
  const section = key ? appearancePanel.querySelector('[data-setting-panel="' + key + '"]') : null;
  appearanceSection = section ? key : null;
  document.getElementById("advancedReset").hidden = appearanceSection !== "advanced";
  document.getElementById("advancedStatus").hidden = appearanceSection !== "advanced";
  if (appearanceSection === "presets" && previous !== "presets") loadAppearancePresets?.();
  for (const group of appearancePanel.querySelectorAll("[data-setting-panel]")) group.hidden = group !== section;
  for (const category of appearanceCategories.querySelectorAll("[data-setting]")) {
    category.setAttribute("aria-expanded", String(category.dataset.setting === appearanceSection));
  }
  appearancePanel.hidden = !section;
  document.body.classList.toggle("appearance-section-open", !!section);
  if (section) {
    document.getElementById("appearanceTitle").textContent = section.dataset.title;
    document.getElementById("appearanceDescription").textContent = section.dataset.description;
    appearancePanel.querySelector(".appearance-body").scrollTop = 0;
  }
  if (!appearanceMenu.hidden && focusTarget) {
    const target = section
      ? section.querySelector('.choice[aria-pressed="true"]') || section.querySelector("[data-setting-focus]") || section.querySelector("input:checked") || section.querySelector("input")
      : appearanceCategories.querySelector('[data-setting="' + (previous || "skin") + '"]');
    if (target) target.focus({ preventScroll: true });
  }
}
function setAppearanceOpen(open, restoreFocus = true) {
  appearanceMenu.hidden = !open;
  appearanceBtn.setAttribute("aria-expanded", String(open));
  document.body.classList.toggle("appearance-open", open);
  showAppearanceSection(null);
  if (open) {
    appearanceMenu.scrollTop = 0;
    appearanceCategories.querySelector("button").focus({ preventScroll: true });
  } else if (restoreFocus) appearanceBtn.focus({ preventScroll: true });
}

function initAppearance() {
  setupChoice(SKINS, "skin", "skinChoices", (id) => (id === "auto" ? autoSkin() : id));
  setupChoice(ICONS, "icon", "iconChoices");
  setupChoice(LAYOUTS, "layout", "layoutChoices");
  setupChoice(MOTIONS, "motion", "motionChoices");
  setupChoice(TRAILS, "trail", "trailChoices");
  setupChoice(SKYS, "sky", "skyChoices");
  setupChoice(FX, "fx", "fxChoices");
  window.addEventListener("pagehide", sendShortcutIcon);
  const colorSchemeMq = matchMedia("(prefers-color-scheme: light)");
  colorSchemeMq.addEventListener("change", () => {
    if (appearanceChoices.skin.value() === "auto" && !(typeof advancedSettings !== "undefined" && advancedSettings.dayNight)) {
      const resolved = autoSkin();
      document.documentElement.dataset.skin = resolved;
      const fav = document.getElementById("fav");
      if (fav) fav.href = "/__favicon?skin=" + encodeURIComponent(resolved);
      syncShortcutIcon(resolved);
    }
  });

  appearanceBtn.addEventListener("click", () => setAppearanceOpen(appearanceMenu.hidden));
  appearanceCategories.addEventListener("click", (event) => {
    const category = event.target.closest("[data-setting]");
    if (category) showAppearanceSection(category.dataset.setting);
  });
  appearanceCategories.addEventListener("pointerover", (event) => {
    // The single-panel layout hides the menu when a section opens. Wait for the click.
    if (event.pointerType !== "mouse" || matchMedia("(max-width: 1000px)").matches) return;
    const category = event.target.closest("[data-setting]");
    if (!category || category.contains(event.relatedTarget)) return;
    const key = category.dataset.setting;
    if (!appearanceSection) showAppearanceSection(key, false);
    else if (key !== appearanceSection) deferAppearanceSection(key);
  });
  // 从右侧菜单斜移到左侧详情时，经过其他分类不会切走当前面板。
  appearanceCategories.addEventListener("pointermove", (event) => {
    if (appearanceHoverTimer === null || event.pointerType !== "mouse" || event.movementX >= 0) return;
    const category = event.target.closest("[data-setting]");
    if (category) deferAppearanceSection(category.dataset.setting);
  });
  appearanceCategories.addEventListener("pointerout", (event) => {
    const category = event.target.closest("[data-setting]");
    if (category && !category.contains(event.relatedTarget)) cancelAppearanceHover();
  });
  appearanceCategories.addEventListener("pointercancel", cancelAppearanceHover);
  window.addEventListener("blur", cancelAppearanceHover);
  appearanceBack.addEventListener("click", () => showAppearanceSection(null));
  document.getElementById("appearanceClose").addEventListener("click", () => showAppearanceSection(null));
  document.getElementById("appearanceMenuClose").addEventListener("click", () => setAppearanceOpen(false));
  document.addEventListener("click", (event) => {
    if (!appearanceMenu.hidden && !appearanceMenu.contains(event.target) && !appearancePanel.contains(event.target) && !appearanceBtn.contains(event.target)) {
      setAppearanceOpen(false, false);
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || appearanceMenu.hidden) return;
    event.preventDefault();
    if (!appearancePanel.hidden) showAppearanceSection(null);
    else setAppearanceOpen(false);
  });
}

function initLayoutDensity() {
  const root = document.documentElement;
  const out = document.getElementById("layoutDensityOut");
  const reset = document.getElementById("layoutDensityReset");
  const increase = document.getElementById("layoutDensityIn");
  const label = document.getElementById("layoutDensityLabel");
  const sizes = {
    60: { name: "极紧凑", card: "104px", compact: "96px", icon: "64px", start: "76px", gap: "6px", columns: "4", cardGap: "7px", padding: "8px", height: "60px", cardIcon: "34px", image: "20px", title: "11px", host: "10px", metaMargin: "4px", metaGap: "4px", tag: "9px", tagPadding: "5px" },
    70: { name: "很紧凑", card: "148px", compact: "126px", icon: "72px", start: "85px", gap: "7px", columns: "3", cardGap: "8px", padding: "9px", height: "66px", cardIcon: "34px", image: "20px", title: "12px", host: "10px", metaMargin: "5px", metaGap: "5px", tag: "10px", tagPadding: "6px" },
    80: { name: "紧凑", card: "168px", compact: "142px", icon: "80px", start: "94px", gap: "8px", columns: "3", cardGap: "10px", padding: "10px", height: "72px", cardIcon: "36px", image: "21px", title: "12px", host: "11px", metaMargin: "6px", metaGap: "5px", tag: "10px", tagPadding: "6px" },
    90: { name: "偏紧凑", card: "190px", compact: "156px", icon: "88px", start: "104px", gap: "10px", columns: "3", cardGap: "11px", padding: "12px", height: "76px", cardIcon: "38px", image: "22px", title: "13px", host: "11px", metaMargin: "7px", metaGap: "6px", tag: "11px", tagPadding: "7px" },
    100: { name: "标准", card: "210px", compact: "170px", icon: "96px", start: "112px", gap: "12px", columns: "2", cardGap: "12px", padding: "14px", height: "80px", cardIcon: "40px", image: "24px", title: "14px", host: "12px", metaMargin: "8px", metaGap: "6px", tag: "11px", tagPadding: "7px" },
    110: { name: "偏舒展", card: "232px", compact: "184px", icon: "106px", start: "122px", gap: "14px", columns: "2", cardGap: "13px", padding: "15px", height: "94px", cardIcon: "42px", image: "25px", title: "15px", host: "13px", metaMargin: "9px", metaGap: "7px", tag: "12px", tagPadding: "8px" },
    120: { name: "舒展", card: "254px", compact: "198px", icon: "116px", start: "132px", gap: "16px", columns: "2", cardGap: "14px", padding: "16px", height: "100px", cardIcon: "44px", image: "26px", title: "16px", host: "13px", metaMargin: "10px", metaGap: "7px", tag: "12px", tagPadding: "8px" }
  };
  let stored = 100;
  try { stored = Number(bookmarkStorage.getItem("bm-card-density")) || 100; } catch (e) {}
  let value = sizes[stored] ? stored : 100;
  const apply = (next, persist = true) => {
    value = Math.max(60, Math.min(120, next));
    const size = sizes[value];
    root.dataset.cardDensity = String(value);
    root.style.setProperty("--bookmark-card-min", size.card);
    root.style.setProperty("--bookmark-compact-min", size.compact);
    root.style.setProperty("--bookmark-icon-min", size.icon);
    root.style.setProperty("--bookmark-start-min", size.start);
    root.style.setProperty("--bookmark-grid-gap", size.gap);
    root.style.setProperty("--bookmark-compact-gap", size.gap);
    root.style.setProperty("--bookmark-list-columns", size.columns);
    root.style.setProperty("--bookmark-card-gap", size.cardGap);
    root.style.setProperty("--bookmark-card-padding", size.padding);
    root.style.setProperty("--bookmark-card-height", size.height);
    root.style.setProperty("--bookmark-card-icon", size.cardIcon);
    root.style.setProperty("--bookmark-card-icon-image", size.image);
    root.style.setProperty("--bookmark-card-title", size.title);
    root.style.setProperty("--bookmark-card-host", size.host);
    root.style.setProperty("--bookmark-card-meta-margin", size.metaMargin);
    root.style.setProperty("--bookmark-card-meta-gap", size.metaGap);
    root.style.setProperty("--bookmark-card-tag", size.tag);
    root.style.setProperty("--bookmark-card-tag-padding", size.tagPadding);
    reset.textContent = value + "%";
    reset.setAttribute("aria-label", value === 100 ? "当前密度 100%，恢复标准" : "当前密度 " + value + "% ，点击恢复标准");
    label.textContent = size.name;
    out.disabled = value === 60;
    increase.disabled = value === 120;
    if (persist) {
      try { bookmarkStorage.setItem("bm-card-density", String(value)); } catch (e) {}
    }
  };
  appearanceDensity = { value: () => value, apply };
  apply(value, false);
  out.addEventListener("click", () => apply(value - 10));
  increase.addEventListener("click", () => apply(value + 10));
  reset.addEventListener("click", () => apply(100));
}

async function encodeWallpaper(canvas, sourceType) {
  const encode = type => new Promise(resolve => canvas.toBlob(resolve, type, .9));
  const webp = await encode("image/webp");
  if (webp?.type === "image/webp") return webp;
  // Browsers without WebP encoding may return PNG. Keep transparency, but compress opaque photos.
  if (sourceType !== "image/jpeg") {
    const ctx = canvas.getContext("2d");
    for (let y = 0; y < canvas.height; y += 128) {
      const { data } = ctx.getImageData(0, y, canvas.width, Math.min(128, canvas.height - y));
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] !== 255) return webp || encode("image/png");
      }
    }
  }
  const jpeg = await encode("image/jpeg");
  return jpeg && (!webp || jpeg.size < webp.size) ? jpeg : webp;
}

// Image blobs stay in this browser. A wallpaper must never consume the JSON preference quota.
async function initWallpaper() {
  const surface = document.getElementById("wallpaper");
  const preview = document.getElementById("wallpaperPreview");
  const choose = document.getElementById("wallpaperChoose");
  const file = document.getElementById("wallpaperFile");
  const reset = document.getElementById("wallpaperReset");
  const remove = document.getElementById("wallpaperRemove");
  const controls = document.getElementById("wallpaperControls");
  const status = document.getElementById("wallpaperStatus");
  const summary = document.getElementById("wallpaperSummary");
  const sliders = [...controls.querySelectorAll("input")];
  const rotation = document.getElementById("rotation");
  const interval = document.getElementById("wallpaperInterval");
  const random = document.getElementById("wallpaperRandom");
  const next = document.getElementById("wallpaperNext");
  let db, picture, objectUrl, timer;
  let album = [], index = 0;
  function advance() {
    if (album.length < 2 || choose.disabled) return;
    const step = random.checked ? 1 + Math.floor(Math.random() * (album.length - 1)) : 1;
    index = (index + step) % album.length;
    apply(album[index], settings());
  }
  function schedule() {
    clearTimeout(timer);
    const root = document.documentElement;
    if (album.length > 1 && !document.hidden && root.dataset.idle !== "on" &&
        root.dataset.power !== "on" && root.dataset.focus !== "on") {
      timer = setTimeout(advance, (Number(interval.value) || 5) * 60000);
    }
  }
  next.onclick = advance;
  window.addEventListener("bm-fx", schedule);

  function paint() {
    const [brightness, blur, shade] = sliders.map(slider => slider.valueAsNumber);
    for (const slider of sliders) {
      slider.nextElementSibling.value = slider.value + (slider.id === "wallpaperBlur" ? " px" : "%");
    }
    for (const target of [surface, preview]) {
      target.style.setProperty("--wall-brightness", brightness + "%");
      target.style.setProperty("--wall-blur", blur + "px");
      target.style.setProperty("--wall-opacity", String(1 - shade / 100));
    }
  }
  function busy(on) {
    interval.disabled = random.disabled = next.disabled = choose.disabled = on;
    controls.disabled = reset.disabled = remove.disabled = on || !picture;
  }
  function apply(blob, values = {}) {
    if (picture !== blob) {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = blob ? URL.createObjectURL(blob) : "";
      picture = blob;
      for (const target of [surface, preview]) {
        target.hidden = !blob;
        target.style.setProperty("--wall-image", blob ? 'url("' + objectUrl + '")' : "none");
      }
    }
    for (const slider of sliders) slider.value = values[slider.id] ?? slider.defaultValue;
    rotation.hidden = album.length < 2;
    interval.value = ["1", "5", "15", "60"].includes(values.interval) ? values.interval : "5";
    random.checked = !!values.random;
    schedule();
    summary.textContent = album.length > 1 ? "轮播 · " + (index + 1) + " / " + album.length : picture ? "已使用本地图片" : "使用主题背景";
    choose.textContent = picture ? "更换图片" : "选择图片";
    paint();
    busy(false);
  }
  function transaction(mode, action) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction("wallpaper", mode);
      const request = action(tx.objectStore("wallpaper"));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  }
  paint();
  try {
    db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("bookmark-images", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("wallpaper");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.onversionchange = () => db.close();
    const record = await transaction("readonly", store => store.get("current"));
    if (Array.isArray(record?.blobs)) album = record.blobs.filter(blob => blob instanceof Blob);
    else if (record?.blob instanceof Blob) album = [record.blob];
    if (album.length) apply(album[0], record.values);
    else busy(false);
  } catch {
    status.textContent = "无法读取壁纸，请允许浏览器使用本地存储后刷新页面。";
    return;
  }

  function settings() {
    return { interval: interval.value, random: random.checked,
      ...Object.fromEntries(sliders.map(input => [input.id, input.valueAsNumber])) };
  }
  let saved = settings();
  async function save(blobs = album) {
    const focused = controls.contains(document.activeElement) ? document.activeElement : null;
    busy(true);
    const values = settings();
    try {
      await transaction("readwrite", store => blobs.length ? store.put({ blobs, values }, "current") : store.delete("current"));
      if (blobs !== album) index = 0;
      album = blobs;
      const blob = album[index] || null;
      saved = values;
      apply(blob, values);
      status.textContent = blob ? "已保存在当前浏览器。" : "已恢复主题背景。";
    } catch {
      apply(picture, saved);
      status.textContent = "未能保存壁纸，请检查浏览器存储空间。";
    }
    if (focused && document.activeElement === document.body) focused.focus({ preventScroll: true });
  }
  choose.addEventListener("click", () => file.click());
  file.addEventListener("change", async () => {
    const selected = [...file.files];
    file.value = "";
    if (!selected.length) return;
    if (selected.length > 12) { status.textContent = "一次最多选择 12 张图片。"; return; }
    busy(true);
    status.textContent = "正在处理图片…";
    try {
      const blobs = [];
      for (const image of selected) {
        const canvas = await localImageCanvas(image, 2560);
        const blob = await encodeWallpaper(canvas, image.type);
        if (!blob) throw Error("无法处理图片，请换一张图片。");
        blobs.push(blob);
      }
      await save(blobs);
    } catch (error) {
      busy(false);
      schedule();
      status.textContent = error.message;
    }
  });
  controls.addEventListener("input", paint);
  controls.addEventListener("change", () => save());
  rotation.addEventListener("change", () => save());
  reset.addEventListener("click", () => {
    for (const slider of sliders) slider.value = slider.defaultValue;
    paint();
    save();
  });
  remove.addEventListener("click", () => save([]));
}
