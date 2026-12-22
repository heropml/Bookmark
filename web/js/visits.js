// Browser-local only. Never include visit records in the preferences or their backups.
const VISITS_KEY = "bm-visits-v1";
const VISITS_LIMIT = 100;

function visitableUrl(href) {
  try {
    const url = new URL(href);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password;
  } catch { return false; }
}

function readVisits() {
  const raw = bookmarkStorage.getItem(VISITS_KEY);
  if (!raw) return { enabled: false, entries: [] };
  const data = JSON.parse(raw);
  if (!Array.isArray(data?.entries) || typeof data.enabled !== "boolean") throw Error("访问记录格式无效");
  const seen = new Set();
  const entries = data.entries.slice(0, VISITS_LIMIT).filter(entry => {
    if (typeof entry?.href !== "string" || seen.has(entry.href) || !visitableUrl(entry.href)
        || !Number.isSafeInteger(entry.count) || entry.count < 1
        || !Number.isSafeInteger(entry.time) || entry.time < 0 || entry.time > 8640000000000000) return false;
    seen.add(entry.href);
    return true;
  });
  return { enabled: data.enabled, entries };
}

function visitRows(entries, itemsByHref, frequent) {
  // Resolve titles and links from today's bookmarks, never from history alone.
  const rows = entries.filter(entry => itemsByHref.has(entry.href) && (!frequent || entry.count >= 2));
  if (frequent) rows.sort((a, b) => b.count - a.count);
  return rows;
}

function initBookmarkVisits(refreshSuggestions = () => {}) {
  const dialog = document.getElementById("visitsDialog");
  const list = document.getElementById("visitsList");
  const enabled = document.getElementById("visitsEnabled");
  const recent = document.getElementById("visitsRecent");
  const frequent = document.getElementById("visitsFrequent");
  const clear = document.getElementById("visitsClear");
  const confirm = document.getElementById("visitsConfirm");
  const cancel = document.getElementById("visitsCancel");
  const status = document.getElementById("visitsStatus");
  const footer = document.getElementById("visitsFooter");
  const date = new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
  let byCount = false;
  let failed = false;

  function showVisits() {
    let data;
    try {
      data = readVisits();
      enabled.disabled = false;
    } catch {
      data = { enabled: false, entries: [] };
      enabled.disabled = true;
    }
    enabled.checked = data.enabled;
    recent.setAttribute("aria-pressed", String(!byCount));
    frequent.setAttribute("aria-pressed", String(byCount));
    clear.hidden = false;
    confirm.hidden = true;
    footer.hidden = !data.entries.length && !enabled.disabled;
    const rows = visitRows(data.entries, itemsByUrl, byCount).filter(entry =>
      typeof organizer === "undefined" || !organizer || organizer.visible(itemsByUrl.get(entry.href)));
    status.textContent = enabled.disabled ? "无法读取访问记录，请检查浏览器存储或清空记录后重试。"
      : failed ? "未能保存更改，请检查浏览器存储空间。"
      : !data.enabled ? (data.entries.length ? "已暂停记录，已有记录仍可查看。" : "开启「记录访问」后，在这里查看打开过的书签。")
      : rows.length ? "" : byCount ? "打开同一书签至少两次后，它会出现在这里。" : "还没有访问记录，打开一个书签试试。";
    list.innerHTML = rows.map(entry => {
      const item = itemsByUrl.get(entry.href);
      const title = item.title || item.host || "未命名书签";
      const link = escapeHtml(item.href);
      return `<li>
        <a href="${link}" data-visit="${link}" target="_blank" rel="noreferrer" title="${escapeHtml(title)}">
          <span class="visit-icon" style="--h:${item.hue}" aria-hidden="true">${item.image ? `<img src="${escapeHtml(item.image)}" alt="">` : escapeHtml(item.symbol || Array.from(title)[0])}</span>
          <span class="visit-site"><strong>${escapeHtml(title)}</strong><small>${escapeHtml(item.host)}</small></span>
          <span class="visit-info">${entry.count} 次<small>${date.format(entry.time)}</small></span>
        </a>
        <button type="button" data-forget="${link}" aria-label="移除记录：${escapeHtml(title)}" title="移除这条记录">×</button>
      </li>`;
    }).join("");
  }

  // Re-read for each action so pausing or clearing in another tab takes effect immediately.
  function changeVisits(update, refresh = true) {
    try {
      const data = readVisits();
      if (update(data) === false) return;
      bookmarkStorage.setItem(VISITS_KEY, JSON.stringify(data));
      failed = false;
    } catch {
      failed = true;
    }
    if (!failed && refresh) refreshSuggestions();
    if (dialog.open) showVisits();
  }
  function record(href) {
    if (!itemsByUrl.has(href) || !visitableUrl(href)) return;
    changeVisits(data => {
      if (!data.enabled) return false;
      const previous = data.entries.find(entry => entry.href === href);
      data.entries = data.entries.filter(entry => entry.href !== href && itemsByUrl.has(entry.href));
      data.entries.unshift({ href, count: (previous?.count || 0) + 1, time: Date.now() });
      data.entries.length = Math.min(data.entries.length, VISITS_LIMIT);
    }, false);
  }
  function opened(event) {
    if (event.defaultPrevented || event.button !== (event.type === "auxclick" ? 1 : 0)) return;
    const link = event.target.closest("a.card[href], a[data-visit]");
    if (!link) return;
    const href = link.dataset.key || link.dataset.visit;
    // Let the browser follow the original link before reordering the dialog's rows.
    if (link.dataset.visit) {
      setTimeout(() => {
        record(href);
        if (dialog.open) [...list.querySelectorAll("a")].find(a => a.dataset.visit === href)?.focus();
      }, 0);
    } else record(href);
  }
  document.addEventListener("click", opened);
  document.addEventListener("auxclick", opened);
  document.getElementById("visitsOpen").addEventListener("click", () => {
    showVisits();
    dialog.showModal();
  });
  document.getElementById("visitsClose").addEventListener("click", () => dialog.close());
  recent.addEventListener("click", () => { byCount = false; showVisits(); });
  frequent.addEventListener("click", () => { byCount = true; showVisits(); });
  enabled.addEventListener("change", () => changeVisits(data => { data.enabled = enabled.checked; }));
  list.addEventListener("click", event => {
    const button = event.target.closest("[data-forget]");
    if (!button) return;
    const index = [...list.querySelectorAll("button")].indexOf(button);
    changeVisits(data => { data.entries = data.entries.filter(entry => entry.href !== button.dataset.forget); });
    const buttons = list.querySelectorAll("button");
    (buttons[Math.min(index, buttons.length - 1)] || (byCount ? frequent : recent)).focus();
  });
  clear.addEventListener("click", () => { clear.hidden = true; confirm.hidden = false; cancel.focus(); });
  cancel.addEventListener("click", () => { showVisits(); clear.focus(); });
  document.getElementById("visitsDelete").addEventListener("click", () => {
    if (enabled.disabled) {
      try { bookmarkStorage.removeItem(VISITS_KEY); failed = false; }
      catch { failed = true; }
      if (!failed) refreshSuggestions();
      showVisits();
    } else changeVisits(data => { data.entries = []; });
    recent.focus();
  });
  window.addEventListener("storage", event => {
    if (event.key !== VISITS_KEY && event.key !== null) return;
    if (dialog.open) showVisits();
    refreshSuggestions();
  });
  return record;
}
