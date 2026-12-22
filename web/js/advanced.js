// Store only explicit overrides. Removing a setting restores the selected theme's own value.
const advancedRanges = {
  opacity: ["卡片不透明度", 0, 100, 72, "%"],
  blur: ["毛玻璃模糊", 0, 30, 8, "px"],
  radius: ["卡片圆角", 0, 36, 18, "px"],
  gap: ["卡片间距", 0, 32, 12, "px"],
  shadow: ["阴影强度", 0, 60, 18, "%"],
  size: ["标题字号", 11, 24, 15, "px"],
  weight: ["标题字重", 300, 900, 600, "", 50]
};
const advancedToggles = {
  dayNight: ["自动昼夜", "07:00 至 19:00 使用浅色主题"],
  minimal: ["极简模式", "隐藏时钟、日期、天气和版本号"],
  power: ["低功耗模式", "暂停动画、壁纸轮播和毛玻璃效果"]
};
const accentChoices = {
  "": "跟随主题", "#36b89a": "青绿", "#38bdf8": "天蓝", "#a78bfa": "淡紫",
  "#fb7185": "玫红", "#f5a642": "琥珀"
};
const fontChoices = {
  system: ["系统默认", "system-ui, sans-serif"],
  sans: ["黑体", '"PingFang SC", "Microsoft YaHei", sans-serif'],
  serif: ["宋体", '"Songti SC", SimSun, serif'],
  round: ["圆体", 'ui-rounded, "Yuanti SC", "YouYuan", sans-serif'],
  mono: ["等宽", "ui-monospace, monospace"]
};
let advancedSettings = {};
let applyAdvanced;
function cleanAdvanced(value) {
  const safe = {};
  for (const [key, [, min, max]] of Object.entries(advancedRanges)) {
    if (Number.isInteger(value?.[key]) && value[key] >= min && value[key] <= max) safe[key] = value[key];
  }
  for (const key of Object.keys(advancedToggles)) if (value?.[key] === true) safe[key] = true;
  if (typeof value?.accent === "string" && /^#[a-f0-9]{6}$/i.test(value.accent)) safe.accent = value.accent;
  if (typeof value?.font === "string" && Object.hasOwn(fontChoices, value.font)) safe.font = value.font;
  return safe;
}
function daytimeSkin(hour = new Date().getHours()) {
  return hour >= 7 && hour < 19 ? "snow" : "aurora";
}

// Shared by first paint and the settings panel. Only accept values from cleanAdvanced.
function paintAdvanced(root, settings) {
  root.dataset.overrides = Object.keys(settings).join(" ");
  root.dataset.power = settings.power ? "on" : "off";
  for (const [key, [,,,, unit]] of Object.entries(advancedRanges)) {
    const value = settings[key];
    root.style.setProperty("--user-" + key, value === undefined ? "" : value + unit);
  }
  root.style.setProperty("--user-font", fontChoices[settings.font]?.[1] || "");
  root.style.setProperty("--skin-accent", settings.accent || "");
}

function initAdvanced() {
  const root = document.documentElement;
  const section = document.createElement("section");
  section.className = "appearance-group";
  section.id = "advanced";
  section.dataset.settingPanel = "advanced";
  section.dataset.title = "高级设置";
  section.dataset.description = "未调整的项目沿用主题。可在「外观方案」中保存当前设置。";
  section.hidden = true;
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "appearance-category";
  trigger.dataset.setting = "advanced";
  trigger.setAttribute("aria-controls", "appearancePanel");
  trigger.setAttribute("aria-expanded", "false");
  trigger.innerHTML = `<span class="appearance-art" aria-hidden="true"><svg viewBox="0 0 52 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
      <path d="M10 13h32M10 24h32M10 35h32" opacity=".55"/><g fill="var(--bg)"><circle cx="21" cy="13" r="4"/><circle cx="35" cy="24" r="4"/><circle cx="16" cy="35" r="4"/></g></svg></span>
      <span class="appearance-category-copy"><b>${section.dataset.title}</b><small>配色、卡片、字体与节能</small></span>
      <span class="appearance-category-arrow" aria-hidden="true"><svg viewBox="0 0 12 12" fill="none"><path d="m4.5 3 3 3-3 3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
  appearanceCategories.append(trigger);
  const fonts = { "": ["跟随主题", "inherit"], ...fontChoices };
  section.innerHTML = `<div class="fine-colors" role="group" aria-label="强调色">
      <span>强调色</span>
      <div class="fine-swatches">
        ${Object.entries(accentChoices).map(([color, label]) =>
          `<input type="radio" name="advancedAccent" data-field="accent" aria-label="${label}" title="${label}" value="${color}" style="--swatch:${color || 'var(--theme-swatch)'}">`).join("")}
        <label class="fine-picker" title="自定义颜色"><input type="color" data-field="accent" aria-label="自定义颜色"></label>
      </div>
    </div>
    <div class="fine-fonts" role="radiogroup" aria-label="字体"><span>字体</span>
      <div>${Object.entries(fonts).map(([key, [label, family]]) =>
        `<label><input type="radio" name="advancedFont" value="${key}" data-field="font"><span style="font-family:${family.replaceAll('"', '&quot;')}">${label}</span></label>`).join("")}</div>
    </div>
    <div class="fine-ranges">
    ${Object.entries(advancedRanges).map(([key, [label,min,max,,,step]]) =>
      `<label class="fine-range">${label}<input type="range" min="${min}" max="${max}" step="${step || 1}" data-field="${key}"><output></output></label>`).join("")}
    </div>
    <div class="fine-toggles">${Object.entries(advancedToggles).map(([key, [label, detail]]) =>
      `<label><span>${label}</span><small>${detail}</small><input type="checkbox" role="switch" data-field="${key}"></label>`).join("")}</div>
    <div class="fine-reset"><button type="button" class="library-button">全部恢复默认</button></div>
    <p role="status"></p>`;
  appearancePanel.querySelector(".appearance-body").append(section);
  const inputs = [...section.querySelectorAll("[data-field]")];
  const status = section.querySelector("p");
  const syncTheme = () => {
    const base = appearanceChoices.skin.value();
    const skin = advancedSettings.dayNight ? daytimeSkin() : base === "auto" ? autoSkin() : base;
    if (skin !== root.dataset.skin) {
      root.dataset.skin = skin;
      const fav = document.getElementById("fav");
      if (fav) fav.href = "/__favicon?skin=" + encodeURIComponent(skin);
      window.dispatchEvent(new Event("bm-fx"));
    }
  };
  applyAdvanced = (value, persist = true) => {
    const next = cleanAdvanced(value);
    const powerChanged = next.power !== advancedSettings.power;
    let saved = true;
    status.textContent = "";
    if (persist) {
      try { saveLibraryValue("bm-advanced", next); }
      catch (error) {
        saved = false;
        status.textContent = "已应用到当前页面，未能保存。" + error.message;
      }
    }
    advancedSettings = next;
    paintAdvanced(root, next);
    for (const input of inputs) {
      const key = input.dataset.field;
      const field = next[key];
      if (input.type === "radio") {
        input.checked = input.value === (field || "").toLowerCase();
      } else if (input.type === "checkbox") input.checked = !!field;
      else if (input.type === "range") {
        const [, min, max, initial, unit] = advancedRanges[key];
        input.value = field ?? initial;
        input.style.setProperty("--progress", (input.value - min) * 100 / (max - min) + "%");
        input.nextElementSibling.textContent = field === undefined ? "默认" : field + unit;
      } else {
        input.value = field || "#70c4ff";
        input.parentElement.classList.toggle("custom", !!field && !Object.hasOwn(accentChoices, field.toLowerCase()));
      }
    }
    syncTheme();
    if (powerChanged) window.dispatchEvent(new Event("bm-fx"));
    return saved;
  };
  function updateField(event) {
    const input = event.target;
    const field = input.dataset.field;
    if (!field) return;
    applyAdvanced({ ...advancedSettings, [field]: input.type === "range" ? input.valueAsNumber :
      input.type === "checkbox" ? input.checked : input.value }, event.type === "change");
  }
  section.addEventListener("input", updateField);
  section.addEventListener("change", updateField);
  section.querySelector("button").onclick = () => applyAdvanced({});
  applyAdvanced(readJson("bm-advanced"), false);
  document.getElementById("skinChoices").addEventListener("click", event => {
    if (event.target.closest(".choice") && advancedSettings.dayNight) applyAdvanced({ ...advancedSettings, dayNight: false });
  });
  const syncFocus = () => {
    root.dataset.idle = document.hidden || !document.hasFocus() ? "on" : "off";
    if (!document.hidden) syncTheme();
    window.dispatchEvent(new Event("bm-fx"));
  };
  window.addEventListener("focus", syncFocus);
  window.addEventListener("blur", syncFocus);
  document.addEventListener("visibilitychange", syncFocus);
  syncFocus();
  setInterval(() => { if (advancedSettings.dayNight && !document.hidden) syncTheme(); }, 60000);
}
