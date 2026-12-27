function themeFaviconUrl(skin) {
  const version = window.BOOKMARK_PREFERENCES?.faviconVersions?.[skin];
  return "/__favicon?skin=" + encodeURIComponent(skin) + (version ? "&v=" + encodeURIComponent(version) : "");
}

function themePreviewUrl(skin) {
  // The largest swatch is 48 CSS pixels. Leave the multi-size ICO to browser tabs.
  return themeFaviconUrl(skin) + "&preview=" + (window.devicePixelRatio > 2.5 ? 256 : 128);
}

try {
  const url = new URL(location.href);
  if (url.searchParams.get("window") === "maximized") {
    try {
      window.moveTo(screen.availLeft, screen.availTop);
      window.resizeTo(screen.availWidth, screen.availHeight);
    } finally {
      url.searchParams.delete("window");
      history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
  }
} catch (e) {}
try {
  document.documentElement.dataset.focus = bookmarkStorage.getItem("bm-focus") === "on" ? "on" : "off";
  document.documentElement.dataset.weatherVisible = bookmarkStorage.getItem("bm-weather-visible") === "off" ? "off" : "on";
  let s = bookmarkStorage.getItem("bm-skin");
  if (s === "auto") s = matchMedia("(prefers-color-scheme: light)").matches ? "snow" : "aurora";
  try {
    const root = document.documentElement;
    advancedSettings = cleanAdvanced(JSON.parse(bookmarkStorage.getItem("bm-advanced") || "{}"));
    paintAdvanced(root, advancedSettings);
    if (advancedSettings.dayNight) {
      root.dataset.baseSkin = root.dataset.skin;
      s = daytimeSkin();
    }
  } catch (e) {} // A damaged advanced preference must not suppress the other settings.
  const i = bookmarkStorage.getItem("bm-icon");
  const l = bookmarkStorage.getItem("bm-layout");
  const m = bookmarkStorage.getItem("bm-motion");
  const f = bookmarkStorage.getItem("bm-fx");
  const t = bookmarkStorage.getItem("bm-trail");
  const k = bookmarkStorage.getItem("bm-sky");
  if (s) document.documentElement.dataset.skin = s;
  if (i) document.documentElement.dataset.icon = i;
  if (l) document.documentElement.dataset.layout = l;
  if (m) document.documentElement.dataset.motion = m;
  if (t) document.documentElement.dataset.trail = t;
  if (k) document.documentElement.dataset.sky = k;
  if (f === "on" || f === "off") document.documentElement.dataset.fx = f;
  // Until the user picks an option, follow the system's reduce-motion setting.
  else if (matchMedia("(prefers-reduced-motion: reduce)").matches) document.documentElement.dataset.fx = "off";
  const fav = document.createElement("link");
  fav.rel = "icon";
  fav.id = "fav";
  fav.href = themeFaviconUrl(s || "aurora");
  document.head.appendChild(fav);
} catch (e) {}
