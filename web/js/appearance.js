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
// Update the launcher once previews settle, or flush the final choice on pagehide.
function syncShortcutIcon(skin) {
  clearTimeout(shortcutIconTimer);
  shortcutIconPending = skin;
  shortcutIconTimer = setTimeout(sendShortcutIcon, 150);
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
  // Apply preferences immediately, but build each preview grid only on its first visit.
  const ensureRendered = () => {
    if (container.children.length) return;
    container.innerHTML = list.map((item) => `
      <button type="button" class="choice" data-value="${item.id}" aria-pressed="${item.id === selectedId}">
        ${appearanceArt.choice(key, item.id)}<b>${item.name}</b>
      </button>`).join("");
  };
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
      if (fav) fav.href = themeFaviconUrl(root.dataset.skin);
      document.getElementById("appearanceBtn").title = "外观 · " + item.name;
      if (syncShortcut) syncShortcutIcon(root.dataset.skin);
    }
    if (key === "fx" || key === "sky") window.dispatchEvent(new Event("bm-fx"));
  };
  // Apply a usable choice without overwriting an invalid legacy value before migration.
  apply(list.some((x) => x.id === cur) ? cur : list[0].id, !!window.BOOKMARK_PREFERENCES?.dockIcon, false);
  appearanceChoices[key] = {
    ensureRendered,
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
  if (section) appearanceChoices[key]?.ensureRendered();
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
  for (const category of appearanceCategories.querySelectorAll("[data-setting]")) {
    category.insertAdjacentHTML("afterbegin", appearanceArt.category(category.dataset.setting));
  }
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
      if (fav) fav.href = themeFaviconUrl(resolved);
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
