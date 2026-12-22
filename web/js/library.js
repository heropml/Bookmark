function applyFocusMode(value) {
  const focus = document.getElementById("focusPreset");
  document.documentElement.dataset.focus = value;
  focus.setAttribute("aria-pressed", String(value === "on"));
  focus.querySelector("span").textContent = value === "on" ? "退出专注" : "专注";
}

function initLibrary() {
  initLibraryManagement();
  const search = document.getElementById("q");
  for (const [id, local] of [["searchAll", false], ["searchLocal", true]]) {
    document.getElementById(id).addEventListener("click", () => {
      state.searchLocal = local;
      state.shown = PAGE;
      render();
      search.focus();
    });
  }
  const pins = document.getElementById("pinnedGrid");
  initPinnedSort(pins);
  pins.addEventListener("click", pickFolder);
  pins.addEventListener("load", handleIconLoad, true);
  pins.addEventListener("error", handleIconError, true);
  document.addEventListener("keydown", (event) => {
    // Enter and Esc also pick or cancel IME candidates; they must not open or clear results.
    if (event.isComposing || event.keyCode === 229) return;
    // Every key press arrives here; only these keys need the dialog check and the card list.
    if (!["Escape", "Enter", "ArrowDown", "ArrowUp"].includes(event.key)) return;
    if (document.querySelector("dialog[open]") || !appearanceMenu.hidden) return;
    const input = event.target === search;
    if (input && event.key === "Escape") {
      search.value = "";
      search.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    // Flush pending input before resolving a target, and don't replace a focused result later.
    if (input && searchTimer) render();
    const navigation = typeof navigationTools !== "undefined" && navigationTools;
    const links = navigation ? navigation.keyboardLinks()
      : [...document.querySelectorAll('#main a.card[href]')].filter(link => !link.closest("[hidden]"));
    const linkAt = index => navigation ? navigation.linkFor(links[index]) : links[index];
    const current = links.indexOf(event.target);
    if (input && event.key === "Enter" && state.q.trim()) {
      linkAt(0)?.click();
      event.preventDefault();
    } else if ((input || current >= 0) && ["ArrowDown", "ArrowUp"].includes(event.key) && links.length) {
      event.preventDefault();
      const next = input ? (event.key === "ArrowDown" ? 0 : links.length - 1) : current + (event.key === "ArrowDown" ? 1 : -1);
      if (next < 0) search.focus();
      else linkAt(Math.min(next, links.length - 1))?.focus();
    }
  });
  const focus = document.getElementById("focusPreset");
  applyFocusMode(document.documentElement.dataset.focus === "on" ? "on" : "off");
  focus.addEventListener("click", () => {
    const next = document.documentElement.dataset.focus === "on" ? "off" : "on";
    try { bookmarkStorage.setItem("bm-focus", next); } catch (e) {}
    applyFocusMode(next);
    window.dispatchEvent(new Event("bm-fx"));
  });
  initBookmarkBackups();
}

function initLibraryManagement() {
  const menu = document.getElementById("libraryManage");
  const trigger = document.getElementById("manageTrigger");
  const weather = document.getElementById("weatherToggle");
  const root = document.documentElement;
  weather.setAttribute("aria-pressed", String(root.dataset.weatherVisible !== "off"));
  weather.addEventListener("click", () => {
    const next = root.dataset.weatherVisible === "off" ? "on" : "off";
    try { bookmarkStorage.setItem("bm-weather-visible", next); }
    catch (error) {
      setLibraryStatus("无法保存天气设置，请查看配置保存提示。");
      return;
    }
    root.dataset.weatherVisible = next;
    weather.setAttribute("aria-pressed", String(next === "on"));
  });
  // Return focus before opening the backup dialog so it can restore focus on close.
  function closeMenu() {
    menu.open = false;
    trigger.focus({ preventScroll: true });
  }
  menu.addEventListener("click", event => {
    if (event.target.closest("button")) closeMenu();
  }, true);
  menu.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.open) {
      event.preventDefault();
      closeMenu();
    }
  });
  const dismiss = event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  };
  document.addEventListener("click", dismiss);
  document.addEventListener("focusin", dismiss);
}

function initPinnedSort(pins) {
  let dragged = null;
  let destination = null;
  let after = false;
  const clearMarker = () => {
    destination?.classList.remove("drop-before", "drop-after");
    destination = null;
  };
  const finish = () => {
    clearMarker();
    dragged?.classList.remove("is-dragging");
    dragged = null;
  };
  pins.addEventListener("dragstart", event => {
    const card = event.target.closest("[data-pinned-url]");
    if (!card || event.target.closest("[data-pin]")) { event.preventDefault(); return; }
    dragged = card;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", card.dataset.pinnedUrl);
    event.dataTransfer.setDragImage(card, card.offsetWidth / 2, card.offsetHeight / 2);
    card.classList.add("is-dragging");
  });
  pins.addEventListener("dragover", event => {
    // External links and bookmarks outside the pinned shelf must not change its order.
    if (!dragged) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    const card = event.target.closest("[data-pinned-url]");
    clearMarker();
    if (!card || card === dragged) return;
    const rect = card.getBoundingClientRect();
    after = event.clientX >= rect.left + rect.width / 2;
    destination = card;
    card.classList.add(after ? "drop-after" : "drop-before");
  });
  pins.addEventListener("dragleave", event => {
    if (!pins.contains(event.relatedTarget)) clearMarker();
  });
  pins.addEventListener("drop", event => {
    if (!dragged) return;
    event.preventDefault();
    const source = dragged.dataset.pinnedUrl;
    const target = destination?.dataset.pinnedUrl;
    const insertAfter = after;
    finish();
    if (target) reorderPinnedBookmark(source, target, insertAfter);
  });
  pins.addEventListener("dragend", finish);
  // Keyboard users move the focused pin one place with Alt+←/→; elsewhere Alt+← stays browser Back.
  pins.addEventListener("keydown", event => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    const item = event.target.closest("[data-pinned-url]");
    if (!step || !item || !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const items = [...pins.querySelectorAll("[data-pinned-url]")];
    const neighbour = items[items.indexOf(item) + step];
    if (!neighbour) return;
    const url = item.dataset.pinnedUrl;
    const control = event.target.closest("[data-pin]") ? "[data-pin]" : "a.card";
    if (!reorderPinnedBookmark(url, neighbour.dataset.pinnedUrl, step > 0)) return;
    const moved = [...pins.querySelectorAll("[data-pinned-url]")].find(node => node.dataset.pinnedUrl === url);
    moved?.querySelector(control)?.focus();
  });
}

function initBookmarkBackups() {
  const dialog = document.getElementById("backupDialog");
  const list = document.getElementById("backupList");
  const status = document.getElementById("backupStatus");
  const panel = document.getElementById("backupConfirmPanel");
  const confirm = document.getElementById("backupRestore");
  const close = document.getElementById("backupClose");
  const cancel = document.getElementById("backupCancel");
  let selected = null;
  let busy = false;
  let backups = [];
  document.getElementById("bookmarkBackups").addEventListener("click", async () => {
    if (document.getElementById("bookmarkSyncConfirm").disabled && document.getElementById("bookmarkSyncCancel").disabled) return;
    document.getElementById("bookmarkSyncDialog").close();
    panel.hidden = true;
    selected = null;
    list.replaceChildren();
    status.textContent = "正在读取本地备份…";
    dialog.showModal();
    try {
      const response = await fetch("/__bookmarks/backups", { cache: "no-store" });
      if (!response.ok) throw new Error("无法读取备份，请确认使用新版后台服务打开主页。");
      const result = await response.json();
      backups = result.backups;
      const unavailable = backups.filter(backup => !backup.count).length;
      status.textContent = unavailable
        ? `${backups.length - unavailable} 份可恢复，另有 ${unavailable} 份空文件或损坏文件保留在 data/.bookmark-backups 中。`
        : backups.length ? `共 ${backups.length} 份备份 · 最新的排在前面` : "还没有备份。下次导入书签时，会先保存当前版本。";
      list.innerHTML = backups.map(backup => {
        const time = escapeHtml(new Date(backup.created * 1000).toLocaleString("zh-CN", { hour12: false }));
        const detail = backup.count ? `${backup.count} 个书签` : "原文件已保留";
        const action = backup.count
          ? `<button type="button" class="library-button" data-backup="${escapeHtml(backup.id)}">恢复此版本</button>`
          : "<span>无法恢复</span>";
        return `<div class="backup-row"><div><strong>${time}</strong><span>${detail}</span></div>${action}</div>`;
      }).join("");
    } catch (error) { status.textContent = error.message || "备份读取失败，请关闭后重试。"; }
  });
  close.addEventListener("click", () => { if (!busy) dialog.close(); });
  dialog.addEventListener("cancel", event => { if (busy) event.preventDefault(); });
  cancel.addEventListener("click", () => {
    panel.hidden = true;
    const button = [...list.querySelectorAll("[data-backup]")].find(item => item.dataset.backup === selected?.id);
    button?.focus();
    selected = null;
  });
  list.addEventListener("click", event => {
    if (busy) return;
    const button = event.target.closest("[data-backup]");
    if (!button) return;
    selected = backups.find(backup => backup.id === button.dataset.backup);
    if (!selected?.count) return;
    document.getElementById("backupConfirmText").textContent = `恢复到 ${new Date(selected.created * 1000).toLocaleString("zh-CN", { hour12: false })} 的 ${selected.count} 个书签？当前书签会先保存为新备份。`;
    panel.hidden = false;
    cancel.focus();
  });
  confirm.addEventListener("click", async () => {
    if (!selected || busy) return;
    busy = true;
    close.disabled = cancel.disabled = confirm.disabled = true;
    for (const button of list.querySelectorAll("button")) button.disabled = true;
    status.textContent = "正在备份当前书签并恢复所选版本…";
    try {
      const response = await fetch("/__bookmarks/restore", {
        method: "POST", headers: { "Content-Type": "application/json", "X-Bookmark-Sync": "1" },
        body: JSON.stringify({ id: selected.id, confirmed: true })
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.message || "恢复失败，请检查目录写入权限。");
      try { bookmarkStorage.removeItem("bm-new"); bookmarkStorage.removeItem("bm-space"); } catch {}
      status.textContent = `已恢复 ${result.count} 个书签，正在刷新主页。`;
      if (!await bookmarkPreferences.flush()) {
        throw new Error("书签已恢复，但配置尚未保存。请先在“配置备份”中导出当前配置，再刷新主页。");
      }
      location.reload();
    } catch (error) {
      status.textContent = error.message || "恢复结果未确认，请刷新后检查书签。";
      busy = false;
      close.disabled = cancel.disabled = confirm.disabled = false;
      for (const button of list.querySelectorAll("button")) button.disabled = false;
    }
  });
}
