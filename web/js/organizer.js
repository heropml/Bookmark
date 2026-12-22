// All changes here affect presentation only. The imported source remains recoverable.
function similarAddress(href) {
  try {
    const url = new URL(href);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return href;
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_.+|gclid|fbclid)$/i.test(key)) url.searchParams.delete(key);
    }
    url.searchParams.sort();
    return url.host.replace(/^www\./, "") + url.pathname.replace(/\/+$/, "") + url.search;
  } catch { return href; }
}

function duplicateGroups(items) {
  const groups = new Map();
  for (const item of items) {
    const key = similarAddress(item.href);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return [...groups.values()].filter(group => group.length > 1);
}

async function bookmarkTool(action, href) {
  if (!LOCAL_SITE_ICONS) throw Error("请通过本地书签服务使用此功能。");
  const response = await fetch("/__bookmarks/tools", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Bookmark-Sync": "1" },
    body: JSON.stringify({ action, href })
  });
  if (!response.ok) throw Error("无法访问书签工具，请检查本地服务版本。");
  return response.json();
}

function readOrganizer() {
  const result = { hidden: new Set(), folders: new Set(), styles: new Map(), spaces: new Map(), readOnly: false };
  const record = value => value && typeof value === "object" && !Array.isArray(value);
  const validList = list => Array.isArray(list) && list.every(entry => typeof entry === "string" && entry.length);
  try {
    const raw = bookmarkStorage.getItem("bm-organizer");
    if (raw === null) return result;
    const data = JSON.parse(raw);
    if (!record(data)) throw Error();
    result.readOnly = Object.keys(data).some(key => !["hidden", "folders", "styles", "spaces"].includes(key));
    for (const field of ["hidden", "folders"]) {
      if (!Object.hasOwn(data, field)) continue;
      if (validList(data[field])) result[field] = new Set(data[field]);
      else result.readOnly = true;
    }
    for (const field of ["styles", "spaces"]) {
      if (!Object.hasOwn(data, field)) continue;
      if (!record(data[field])) { result.readOnly = true; continue; }
      for (const [name, value] of Object.entries(data[field])) {
        const valid = field === "spaces" ? validList(value) : record(value) &&
          typeof value.icon === "string" && Array.from(value.icon).length <= 16 &&
          typeof value.color === "string" && /^#[0-9a-f]{6}$/i.test(value.color);
        if (!name.trim() || !valid) { result.readOnly = true; continue; }
        result[field].set(name, field === "spaces" ? new Set(value) : value);
      }
    }
  } catch { result.readOnly = true; }
  return result;
}

function initOrganizer() {
  const data = readOrganizer();
  const warning = "书签整理配置读取不完整，已暂停修改。请先在「配置备份」中导出或恢复配置。";
  const strings = list => Array.isArray(list) ? list.filter(x => typeof x === "string" && x) : [];
  let { hidden, folders, styles, spaces } = data;
  const recent = readJson("bm-new");
  const fresh = Date.now() - recent?.time < 7 * 86400000;
  if (recent && !fresh) {
    try { bookmarkStorage.removeItem("bm-new"); } catch {}
  }
  let active = "";
  try { active = bookmarkStorage.getItem("bm-space") || ""; } catch {}
  if (!spaces.has(active)) active = "";
  const paths = [...new Set(ITEMS.flatMap(item => {
    const parts = item.path.split("/");
    return parts.map((part, i) => parts.slice(0, i + 1).join("/"));
  }))];
  const inHiddenFolder = item => {
    if (!folders.size) return false;
    let path = item.path;
    while (path) {
      if (folders.has(path)) return true;
      if (!path.includes("/")) break;
      path = path.slice(0, path.lastIndexOf("/"));
    }
    return false;
  };
  const isHidden = item => hidden.has(item.href) || inHiddenFolder(item);
  organizer = {
    visible: item => !isHidden(item) && (!active || spaces.get(active)?.has(item.href)),
    fresh: new Set(fresh ? strings(recent.urls) : []),
    decorate() {
      if (!styles.size) return;
      for (const el of document.querySelectorAll("#nav [data-folder], #main [data-folder], #main [data-board]")) {
        const style = styles.get(el.dataset.folder || el.dataset.board);
        if (!style) continue;
        el.style.setProperty("--folder-tint", style.color);
        el.classList.add("tinted");
        if (!style.icon) continue;
        const board = el.matches("[data-board]");
        const label = !board && el.querySelector(".ico > span");
        if (label) label.textContent = style.icon;
        else if (!board || !el.querySelector("h2 [data-folder]")) {
          const parent = board ? el.querySelector("h2 .accordion-name") || el.querySelector("h2") : el;
          if (!parent || parent.querySelector(".folder-symbol")) continue;
          const glyph = document.createElement("i");
          glyph.className = "folder-symbol";
          glyph.setAttribute("aria-hidden", "true");
          glyph.textContent = style.icon;
          parent.prepend(glyph);
        }
      }
    }
  };
  const dialog = document.createElement("dialog");
  dialog.className = "sync-dialog studio";
  dialog.id = "organizer";
  dialog.setAttribute("aria-labelledby", "organizerHeading");
  dialog.innerHTML = `
    <div class="sync-head"><div><h2 id="organizerHeading">书签管理</h2><p>管理所有工作空间的书签，仅影响此主页。</p></div>
      <button class="sync-close" aria-label="关闭" data-do="close">×</button></div>
    <nav class="studio-tabs">${["批量整理", "分类", "工作空间", "查重复", "查失效", "图标缓存"].map((label, i) =>
      `<button data-tab="${i}">${label}</button>`).join("")}</nav>
    <div id="studioTools"></div>
    <div id="studioRows"></div>
    <div id="studioActions"></div>
    <textarea id="studioCopy" readonly hidden rows="3" aria-label="已选书签网址"></textarea>
    <div role="status" id="studioStatus"></div>`;
  document.body.append(dialog);
  const byId = id => document.getElementById(id);
  const selector = byId("spaceSwitch");
  const rows = byId("studioRows");
  const tools = byId("studioTools");
  const actions = byId("studioActions");
  const status = byId("studioStatus");
  const copy = byId("studioCopy");
  let tab = 0, run = 0, filtered = [], limit = 80, checking = false;
  const selected = new Set();
  const results = new Map();
  const option = (key, label = key) => `<option value="${escapeHtml(key)}">${escapeHtml(label)}</option>`;
  const button = (id, label) => `<button data-do="${id}">${label}</button>`;
  const mark = content => `<small>${escapeHtml(content)}</small>`;
  function updateSpaces() {
    selector.hidden = !spaces.size;
    selector.innerHTML = option("", "全部空间") + [...spaces.keys()].map(name => option(name)).join("");
    selector.value = active;
  }
  function switchSpace(name) {
    if (active !== name) {
      boardLimits.clear();
      accordionCollapsed.clear();
    }
    active = name;
    try {
      bookmarkStorage.setItem("bm-space", name);
      bookmarkStorage.setItem("bm-folder", "");
    } catch {}
    state.folder = state.q = byId("q").value = "";
    state.shown = PAGE;
    state.searchLocal = false;
    document.body.classList.remove("searching");
    updateSpaces();
    render();
    window.scrollTo(0, 0);
  }
  selector.addEventListener("change", () => switchSpace(selector.value));
  updateSpaces();

  function persist(change) {
    if (data.readOnly) throw Error(warning);
    // Stage changes in copies so exceeding the preference quota cannot hide cards until reload.
    const next = { hidden: new Set(hidden), folders: new Set(folders), styles: new Map(styles), spaces: new Map(spaces) };
    change(next);
    saveLibraryValue("bm-organizer", {
      hidden: [...next.hidden], folders: [...next.folders], styles: Object.fromEntries(next.styles),
      spaces: Object.fromEntries([...next.spaces].map(([name, set]) => [name, [...set]]))
    });
    ({ hidden, folders, styles, spaces } = next);
    if (active && !spaces.has(active)) return switchSpace("");
    if (state.folder && !ITEMS.some(item => organizer.visible(item) && inFolder(item))) {
      state.folder = "";
      state.searchLocal = false;
      state.shown = PAGE;
      try { bookmarkStorage.setItem("bm-folder", ""); } catch {}
    }
    updateSpaces();
    render();
  }

  function selectionCount() {
    if (!copy.hidden) {
      copy.hidden = true;
      copy.value = status.textContent = "";
    }
    const current = filtered.reduce((count, item) => count + Number(selected.has(item.href)), 0);
    const outside = selected.size - current;
    byId("selectionCount").textContent = `当前已选 ${current} / ${filtered.length}` +
      (outside ? ` · 筛选外已选 ${outside}，共操作 ${selected.size} 项` : "");
    for (const el of actions.querySelectorAll("button")) el.disabled = selected.size === 0;
    const all = byId("selectAll");
    all.checked = filtered.length > 0 && current === filtered.length;
    all.indeterminate = current > 0 && current < filtered.length;
  }
  function showItems() {
    const words = byId("studioQuery").value.toLowerCase().trim().split(/\s+/);
    const mode = byId("studioFilter").value;
    const path = byId("studioPath").value;
    filtered = ITEMS.filter(item => {
      if (path && item.path !== path && !item.path.startsWith(path + "/")) return false;
      if (!words.every(word => item.search.includes(word))) return false;
      if (mode === "hidden") return isHidden(item);
      if (mode === "pinned") return pinnedUrls.includes(item.href);
      if (mode === "new") return organizer.fresh.has(item.href);
      if (mode === "current") return organizer.visible(item);
      if (mode.startsWith("tag:")) return item.tags.split(" ").includes(mode.slice(4));
      return true;
    });
    const top = rows.scrollTop;
    rows.innerHTML = filtered.slice(0, limit).map(item => `<label class="studio-row">
      <input type="checkbox" data-url="${escapeHtml(item.href)}" ${selected.has(item.href) ? "checked" : ""}>
      <span><b>${escapeHtml(item.title)}</b>${mark([item.path, item.host, item.tags].filter(Boolean).join(" · "))}</span>
      ${mark([hidden.has(item.href) ? "已隐藏" : inHiddenFolder(item) ? "分类隐藏" : "", pinnedUrls.includes(item.href) ? "置顶" : ""].filter(Boolean).join(" · "))}
      </label>`).join("") || "<p>没有符合条件的书签</p>";
    if (limit < filtered.length) rows.insertAdjacentHTML("beforeend", button("more", "再显示 80 条"));
    rows.scrollTop = top;
    selectionCount();
  }
  function filterOptions() {
    const tags = new Set(ITEMS.flatMap(item => item.tags.split(" ").filter(Boolean)));
    return option("", "全部状态") + option("current", "当前空间可见") + option("hidden", "已隐藏")
      + option("pinned", "已置顶") + option("new", "最近新增")
      + [...tags].map(tag => option("tag:" + tag, "#" + tag)).join("");
  }
  function batch() {
    tools.innerHTML = `<div class="studio-line">
      <input type="search" id="studioQuery" aria-label="搜索全部书签" placeholder="搜索名称、网址、标签或拼音">
      <select id="studioPath" aria-label="筛选分类">${option("", "全部分类")}${paths.map(path => option(path)).join("")}</select>
      <select id="studioFilter" aria-label="筛选状态">${filterOptions()}</select></div>
      <div class="studio-line"><label><input type="checkbox" id="selectAll"> 全选筛选结果</label>
      <span id="selectionCount"></span>${button("clear", "清空选择")}</div>`;
    actions.innerHTML = `<div class="studio-line">${button("pin","置顶")}${button("unpin","取消置顶")}${button("hide","隐藏")}${button("show","恢复显示")}${button("copy","复制网址")}</div>
      <div class="studio-line"><input id="bulkTag" maxlength="80" placeholder="标签，用空格分隔" aria-label="批量标签">${button("tag","加标签")}${button("untag","移除标签")}</div>
      <div class="studio-line"><input id="spaceName" list="spaceNames" maxlength="32" placeholder="新建或选择工作空间" aria-label="工作空间名称"><datalist id="spaceNames">${[...spaces.keys()].map(name => option(name)).join("")}</datalist>${button("addSpace","加入空间")}${button("removeSpace","移出空间")}</div>`;
    for (const id of ["studioQuery","studioFilter","studioPath"]) byId(id).oninput = () => {
      limit = 80;
      rows.scrollTop = 0;
      showItems();
    };
    byId("selectAll").onchange = event => {
      for (const item of filtered) {
        if (event.target.checked) selected.add(item.href);
        else selected.delete(item.href);
      }
      showItems();
    };
    showItems();
  }
  rows.addEventListener("change", event => {
    const href = event.target.dataset.url;
    if (!href) return;
    if (event.target.checked) selected.add(href);
    else selected.delete(href);
    selectionCount();
  });
  function showFolders() {
    tools.textContent = "隐藏分类会同时隐藏下级分类。图标可填单字或表情。";
    rows.innerHTML = paths.map((path, index) => {
      const style = styles.get(path);
      const title = escapeHtml(path);
      return `<div class="studio-row" data-index="${index}"><span>${title}</span>
        <input type="text" aria-label="${title}图标" maxlength="16" placeholder="图标" value="${escapeHtml(style?.icon || "")}">
        <input type="color" aria-label="${title}颜色" value="${style?.color || "#54a4ca"}">
        ${button("style", "保存")}${button("default", "默认")}${button("folder", folders.has(path) ? "恢复" : "隐藏")}</div>`;
    }).join("");
  }
  function showSpaces() {
    tools.textContent = "在「批量整理」中选择书签并输入名称，即可创建空间。主页可随时切换。";
    rows.innerHTML = `<div class="studio-row"><span>全部空间</span>${button("switch", active ? "切换" : "当前")}</div>` +
      [...spaces].map(([name, set]) => `<div class="studio-row" data-name="${escapeHtml(name)}"><span>${escapeHtml(name)}${mark(set.size + " 个网址")}</span>${button("switch", active === name ? "当前" : "切换")}${button("delete", "删除空间")}</div>`).join("");
  }
  async function duplicates(version) {
    let extra = [];
    tools.textContent = "正在比对书签…";
    let description = "已忽略协议、跟踪参数和页内锚点。隐藏前请核对完整网址。";
    if (LOCAL_SITE_ICONS) {
      try { extra = (await bookmarkTool("duplicates")).extra; }
      catch { description += " 未能读取已去重的原始记录。"; }
    }
    if (version !== run) return;
    const groups = duplicateGroups([...ITEMS, ...extra]);
    tools.textContent = `发现 ${groups.length} 组。${description}`;
    rows.innerHTML = groups.map(group => `<section><b>${new Set(group.map(x => x.href)).size === 1 ? "相同网址" : "相似网址"}</b>${group.map(item =>
      `<div class="studio-row" data-href="${escapeHtml(item.href)}"><span>${escapeHtml(item.title)}${mark(item.path)}${mark(item.href)}</span>${extra.includes(item) ? mark("已自动去重") : button("duplicate", hidden.has(item.href) ? "恢复" : "隐藏")}</div>`).join("")}</section>`).join("") || "<p>未发现重复书签</p>";
  }
  function showChecks() {
    tools.innerHTML = `<p>仅向已保存的公网网页发送 HEAD 请求，会向对应站点暴露访问地址。跳过内网、特殊端口和带凭据的网址。重定向不跟随，异常请人工复核。</p>
      <div class="studio-line">${button("check", selected.size ? "检查已选 " + selected.size + " 个" : "检查全部 " + itemsByUrl.size + " 个")}
      <select id="checkFilter" aria-label="检查结果"><option>异常与待核实</option><option>疑似失效</option><option>全部结果</option></select></div>`;
    byId("checkFilter").onchange = showResults;
    showResults();
  }
  function showResults() {
    const filter = byId("checkFilter").value;
    const report = [...results].filter(([, value]) => filter === "全部结果" || (filter === "疑似失效" ? value.startsWith(filter) : value !== "正常"));
    rows.innerHTML = report.map(([href, value]) => {
      const item = itemsByUrl.get(href);
      const link = visitableUrl(href) ? `<a href="${escapeHtml(href)}" target="_blank" rel="noreferrer">${escapeHtml(item.title)}</a>` : escapeHtml(item.title);
      return `<div class="studio-row" data-href="${escapeHtml(href)}"><span>${link}${mark(href)}</span>${mark(value)}${button("duplicate", hidden.has(href) ? "恢复" : "隐藏")}</div>`;
    }).join("") || `<p>${results.size ? "暂无符合条件的记录" : "尚未检查"}</p>`;
  }
  async function checkLinks(target) {
    if (checking) {
      checking = false;
      showResults();
      run++;
      target.textContent = "重新检查";
      status.textContent = "已停止，保留本次结果。";
      return;
    }
    if (!LOCAL_SITE_ICONS) throw Error("链接检查需要本地书签服务。");
    const version = ++run;
    checking = true;
    results.clear();
    showResults();
    target.textContent = "停止检查";
    const queue = [...(selected.size ? selected : itemsByUrl.keys())];
    const total = queue.length;
    async function worker() {
      while (version === run && queue.length) {
        const href = queue.shift();
        let result;
        try { result = (await bookmarkTool("check", href)).status; }
        catch { result = "检查失败"; }
        if (version !== run) return;
        results.set(href, result);
        status.textContent = `已检查 ${results.size} / ${total}${results.size === total ? " · 完成" : ""}`;
        if (results.size % 10 === 0 || results.size === total) showResults();
      }
    }
    await Promise.all([worker(), worker(), worker()]);
    if (version === run) {
      checking = false;
      target.textContent = "重新检查";
    }
  }

  async function showCache(version) {
    tools.textContent = "清除本机的网站图标缓存，并重新请求当前页面使用的图标。自定义图片不受影响。";
    if (!LOCAL_SITE_ICONS) { rows.textContent = "图标缓存管理需要本地书签服务。"; return; }
    try {
      const cache = await bookmarkTool("cache");
      if (version !== run) return;
      rows.innerHTML = `<p>图标 ${cache.count} 个 · ${(cache.bytes / 1048576).toFixed(2)} MB · 未找到图标 ${cache.misses || 0} 条</p>${button("refresh", "清空缓存并刷新") }`;
    } catch (error) { if (version === run) status.textContent = error.message; }
  }
  function openTab(index) {
    tab = index;
    run++;
    checking = false;
    for (const el of dialog.querySelectorAll("[data-tab]")) el.setAttribute("aria-pressed", String(+el.dataset.tab === tab));
    copy.hidden = true;
    copy.value = "";
    rows.textContent = actions.textContent = tools.textContent = status.textContent = "";
    rows.scrollTop = 0;
    [batch, showFolders, showSpaces, duplicates, showChecks, showCache][tab](run);
    if (data.readOnly && tab < 3) status.textContent = warning;
  }
  async function act(target) {
    const action = target.dataset.do;
    const row = target.closest(".studio-row");
    const path = paths[row?.dataset.index];
    const name = row?.dataset.name || byId("spaceName")?.value.trim() || "";
    const count = selected.size;
    if (action === "close") return dialog.close();
    if (action === "more") { limit += 80; return showItems(); }
    if (action === "clear") { selected.clear(); return showItems(); }
    if (action === "check") return checkLinks(target);
    if (action === "refresh") {
      if (!window.confirm("清空本机网站图标缓存并重新加载？")) return;
      const version = run;
      const cache = await bookmarkTool("clear");
      iconRevision = cache.iconRevision || String(Date.now());
      navigationTools.invalidate();
      render();
      if (version !== run) return;
      status.textContent = "缓存已清空，已请求刷新。";
      return showCache(run);
    }
    if (action === "switch") { switchSpace(name); return dialog.close(); }
    if (action === "copy") {
      const version = run;
      const text = [...selected].join("\n");
      try {
        await navigator.clipboard.writeText(text);
        if (version !== run) return;
        copy.hidden = true;
        copy.value = "";
        status.textContent = `已复制 ${count} 个网址`;
      } catch {
        if (version !== run) return;
        status.textContent = "无法写入剪贴板，请手动复制下方已选中的网址。";
        copy.value = text;
        copy.hidden = false;
        copy.focus();
        copy.select();
      }
      return;
    }
    if (action === "pin" || action === "unpin") {
      const next = action === "pin" ? [...new Set([...pinnedUrls, ...selected])] : pinnedUrls.filter(url => !selected.has(url));
      if (next.length > 2000) throw Error("最多置顶 2000 个网址。");
      saveLibraryValue("bm-pins", next);
      pinnedUrls = next;
      render();
    } else if (action === "tag" || action === "untag") {
      const labels = byId("bulkTag").value.split(/[\s,，]+/).filter(Boolean);
      if (!labels.length) throw Error("请先输入标签。");
      const next = new Map(bookmarkCustom);
      for (const url of selected) {
        const custom = { ...next.get(url) };
        const tags = new Set((custom.tags || "").split(" ").filter(Boolean));
        for (const label of labels) {
          if (action === "tag") tags.add(label);
          else tags.delete(label);
        }
        custom.tags = [...tags].join(" ");
        if (custom.tags.length > 160) throw Error("单个书签的标签总长最多 160 字。");
        if (!custom.tags) delete custom.tags;
        if (Object.keys(custom).length) next.set(url, custom);
        else next.delete(url);
      }
      saveCustomMap(next);
      render();
      const filter = byId("studioFilter");
      const mode = filter.value;
      filter.innerHTML = filterOptions();
      filter.value = mode;
      if (filter.selectedIndex < 0) filter.value = "";
    } else if (action === "hide" || action === "show") {
      persist(next => {
        for (const href of selected) {
          if (action === "hide") next.hidden.add(href);
          else next.hidden.delete(href);
        }
      });
    } else if (action === "duplicate") {
      const href = row.dataset.href;
      if (hidden.has(href)) persist(next => next.hidden.delete(href));
      else {
        if (!window.confirm("确认在主页隐藏这个网址？可在批量整理中恢复。")) return;
        persist(next => next.hidden.add(href));
      }
      target.textContent = hidden.has(href) ? "恢复" : "隐藏";
      return;
    } else if (tab === 1) {
      persist(next => {
        if (action === "folder") {
          if (folders.has(path)) next.folders.delete(path);
          else next.folders.add(path);
        } else if (action === "style") next.styles.set(path, {
          icon: row.querySelector('[type="text"]').value.trim(), color: row.querySelector('[type="color"]').value
        });
        else next.styles.delete(path);
      });
      // Preserve edits and focus in other rows, including when toggling visibility.
      if (action === "folder") target.textContent = folders.has(path) ? "恢复" : "隐藏";
      else {
        row.querySelector('[type="text"]').value = styles.get(path)?.icon || "";
        row.querySelector('[type="color"]').value = styles.get(path)?.color || "#54a4ca";
      }
      status.textContent = "已更新 " + path;
      return;
    } else if (action === "delete") {
      if (!window.confirm("删除工作空间「" + name + "」？其中的书签会保留。")) return;
      persist(next => next.spaces.delete(name));
      return showSpaces();
    } else if (action === "addSpace" || action === "removeSpace") {
      if (!name || (action === "removeSpace" && !spaces.has(name))) throw Error("请填写工作空间名称。");
      const set = new Set(spaces.get(name));
      for (const href of selected) {
        if (action === "addSpace") set.add(href);
        else set.delete(href);
      }
      persist(next => next.spaces.set(name, set));
      byId("spaceNames").innerHTML = [...spaces.keys()].map(key => option(key)).join("");
    }
    showItems();
    status.textContent = `已更新 ${count} 个书签` + (action === "show" ? "。隐藏的分类请在「分类」中恢复。" : "");
  }
  dialog.addEventListener("click", async event => {
    const target = event.target.closest("button");
    if (!target) return;
    if (target.dataset.tab) return openTab(+target.dataset.tab);
    try { await act(target); }
    catch (error) { status.textContent = error.message || "操作未完成，请检查权限。"; }
  });
  byId("organizeOpen").addEventListener("click", () => {
    selected.clear();
    limit = 80;
    openTab(0);
    dialog.showModal();
    byId("studioQuery").focus();
  });
  dialog.addEventListener("close", () => { run++; checking = false; });
}
