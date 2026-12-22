// Limit the contribution of history so it only breaks ties within a search rank.
function historyScores() {
  const scores = new Map();
  try {
    const visits = readVisits();
    if (visits.enabled) visits.entries.forEach(({ href, count }, index) => {
      scores.set(href, .49 / (index + 1) + .49 * count / (count + 3));
    });
  } catch { /* History is optional. */ }
  return scores;
}

function initLauncher() {
  const modifier = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform || "") ? "⌥" : "Alt";
  const dialog = document.createElement("dialog");
  dialog.id = "launcher";
  dialog.className = "sync-dialog studio";
  dialog.setAttribute("aria-label", "快捷启动");
  dialog.innerHTML = `<div class="sync-head"><input type="search" placeholder="快速打开书签，支持拼音、标签、域名" aria-label="快速搜索" autocomplete="off" autofocus>
    <button class="sync-close" aria-label="关闭">×</button></div><div id="launchResults"></div>
    <small>↑ ↓ 选择 · Enter 打开 · Esc 关闭 · 在主页点空白处后按 ${modifier} 1–9 打开置顶</small>`;
  document.body.append(dialog);
  const input = dialog.querySelector("input");
  const results = dialog.querySelector("#launchResults");
  const trigger = document.getElementById("launcherOpen");
  trigger.textContent = "快捷启动 · " + modifier + " K";
  let index = 0;
  function update() {
    const query = input.value.trim().toLowerCase();
    const terms = query.split(/\s+/);
    const scores = historyScores();
    const pins = new Set(pinnedUrls);
    const rank = item => (query ? searchRank(item, query, terms) : pins.has(item.href) ? 0 : 1) - (scores.get(item.href) || 0);
    const matches = ITEMS.filter(item => organizer.visible(item) && safeHref(item.href) && terms.every(term => item.search.includes(term)));
    const ordered = matches.map(item => ({ item, score: rank(item) })).sort((a, b) => a.score - b.score);
    index = 0;
    results.innerHTML = ordered.slice(0, 10).map(({ item }, i) => {
      const href = escapeHtml(item.href);
      return `<a class="studio-row" href="${href}" data-visit="${href}" target="_blank" rel="noreferrer" aria-current="${!i}">
        <span><b>${escapeHtml(item.title)}</b><small>${escapeHtml(item.host + " · " + item.path)}</small></span>
        <small>${pins.has(item.href) ? "置顶" : scores.has(item.href) ? "最近访问" : ""}</small></a>`;
    }).join("") || "<p>没有匹配的书签</p>";
    results.scrollTop = 0;
  }
  function show() {
    if (document.querySelector("dialog[open]")) return;
    if (!appearanceMenu.hidden) setAppearanceOpen(false, false);
    input.value = "";
    update();
    dialog.showModal();
  }
  trigger.addEventListener("click", show);
  dialog.querySelector("button").onclick = () => dialog.close();
  results.onclick = event => { if (event.target.closest("a")) dialog.close(); };
  input.addEventListener("input", update);
  input.addEventListener("keydown", event => {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === "Escape") {
      event.preventDefault();
      dialog.close();
      return;
    }
    const links = results.querySelectorAll("a");
    if (!links.length) return;
    if (event.key === "Enter") {
      event.preventDefault();
      links[index].click();
    } else if (["ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      links[index].setAttribute("aria-current", "false");
      index = (index + links.length + (event.key === "ArrowDown" ? 1 : -1)) % links.length;
      links[index].setAttribute("aria-current", "true");
      links[index].scrollIntoView({ block: "nearest" });
    }
  });
  document.addEventListener("keydown", event => {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing ||
        event.repeat || event.target.isContentEditable || event.target.closest?.("input, textarea, select") ||
        document.querySelector("dialog[open]")) return;
    if (event.code === "KeyK") {
      event.preventDefault();
      show();
    } else if (/^Digit[1-9]$/.test(event.code)) {
      const items = pinnedUrls.map(url => itemsByUrl.get(url)).filter(item => item && organizer.visible(item));
      const item = items[Number(event.code.slice(-1)) - 1];
      if (!item || !safeHref(item.href)) return;
      event.preventDefault();
      const link = document.createElement("a");
      link.href = link.dataset.visit = item.href;
      link.target = "_blank";
      link.rel = "noreferrer";
      document.body.append(link);
      link.click();
      link.remove();
    }
  });
}

function initNavigation() {
  initLauncher();
  const main = document.getElementById("main");
  const positions = new Map();
  const view = () => JSON.stringify([document.getElementById("spaceSwitch").value, document.documentElement.dataset.layout, state.folder]);
  const slots = [];
  const template = document.createElement("template");
  const cache = new Map();
  let heights = new WeakMap();
  let stale = false;
  const supportsObserver = typeof IntersectionObserver === "function";

  // An offscreen tile measured in a previous layout must not set the height of a table row.
  if (supportsObserver && typeof MutationObserver === "function") {
    new MutationObserver(() => {
      heights = new WeakMap();
      for (const slot of main.querySelectorAll(".card-slot[style]")) slot.style.removeProperty("height");
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-layout", "data-card-density"] });
  }

  // A lightweight box stays in the grid so responsive columns and table rows keep their place.
  // Only the overscanned viewport owns full cards, image requests and interaction controls.
  function mount(slot) {
    const { item, fullPath } = slots[slot.dataset.slot];
    const entry = cache.get(item);
    if (entry && entry.fullPath === fullPath && entry.folder === activeFolder() &&
        entry.custom === bookmarkCustom.get(item.href) && entry.pinned === pinnedUrls.includes(item.href)) {
      cache.delete(item);
      const card = entry.card;
      if (entry.query !== state.q) {
        for (const [selector, text] of [["h3",item.title], ["p",item.host], [".bookmark-note:not(.bookmark-tags)",item.note]]) {
          const field = card.querySelector(selector);
          if (!field) continue;
          const badge = field.querySelector(".new-mark");
          field.innerHTML = searchTextHtml(text);
          if (badge) field.prepend(badge);
        }
        const tags = card.querySelector(".bookmark-tags");
        if (tags) tags.innerHTML = item.tags.split(" ").map(tag => "#" + searchTextHtml(tag)).join(" ");
      }
      const link = card.querySelector(".card");
      link.classList.remove("is-tilting");
      link.style.removeProperty("--rx");
      link.style.removeProperty("--ry");
      slot.replaceWith(card);
      card.dataset.slot = slot.dataset.slot;
      return card;
    }
    template.innerHTML = cardHtml(item, { fullPath });
    const card = template.content.firstElementChild;
    card.dataset.slot = slot.dataset.slot;
    slot.replaceWith(card);
    return card;
  }

  const viewport = supportsObserver && new IntersectionObserver(entries => {
    for (const entry of entries) {
      const node = entry.target;
      if (!node.isConnected) continue;
      if (entry.isIntersecting && node.classList.contains("card-slot")) {
        viewport.unobserve(node);
        viewport.observe(mount(node));
      } else if (!entry.isIntersecting && node.classList.contains("bookmark-item") &&
                 !node.contains(document.activeElement) && entry.boundingClientRect.height) {
        const slot = document.createElement("div");
        slot.dataset.slot = node.dataset.slot;
        slot.style.height = entry.boundingClientRect.height + "px";
        heights.set(slots[node.dataset.slot].item, slot.style.height);
        slot.className = "card-slot";
        viewport.unobserve(node);
        node.replaceWith(slot);
        viewport.observe(slot);
      }
    }
  }, { rootMargin: "750px 500px" });
  function renderNextPage() {
    // Reattaching a reused card should not interrupt keyboard navigation.
    const focused = document.activeElement;
    render();
    if (focused?.isConnected && main.contains(focused)) focused.focus({ preventScroll: true });
  }
  const paging = supportsObserver && new IntersectionObserver(entries => {
    if (categoryArrangementActive || searchTimer || !entries.some(e => e.isIntersecting && e.target.isConnected)) return;
    state.shown += PAGE;
    renderNextPage();
  }, { rootMargin: "180px 80px" });
  // A shelf's last button can be visible on first paint. Only an actual horizontal
  // scroll to the end of that row should load another page.
  main.addEventListener("scroll", event => {
    const grid = event.target;
    if (categoryArrangementActive || searchTimer || document.documentElement.dataset.layout !== "shelves" ||
        !grid.matches(".collection-group .grid") || grid.scrollLeft <= 0 ||
        grid.scrollLeft + grid.clientWidth < grid.scrollWidth - 1) return;
    const name = grid.lastElementChild?.dataset.boardMore;
    if (name === undefined) return;
    boardLimits.set(name, (boardLimits.get(name) || BOARD_PAGE) + BOARD_PAGE);
    renderNextPage();
  }, true);

  function shelfOffsets() {
    const offsets = new Map();
    if (document.documentElement.dataset.layout === "shelves") {
      for (const grid of main.querySelectorAll(".collection-group .grid")) {
        if (grid.scrollLeft) offsets.set(grid.parentElement.dataset.board, grid.scrollLeft);
      }
    }
    return offsets;
  }
  function positionShelves(offsets) {
    if (!offsets?.size) return;
    for (const grid of main.querySelectorAll(".collection-group .grid")) {
      grid.scrollLeft = offsets.get(grid.parentElement.dataset.board) || 0;
    }
  }
  let folder, query, offsets, previousView;
  navigationTools = {
    collecting: false,
    scores: null,
    showSuggestions(items) {
      this.scores = state.q.trim() ? historyScores() : null;
      const row = document.getElementById("suggestedLinks");
      row.replaceChildren();
      if (!this.scores?.size) return;
      const top = items.filter(item => this.scores.has(item.href) && safeHref(item.href))
        .sort((a, b) => this.scores.get(b.href) - this.scores.get(a.href)).slice(0, 3);
      if (!top.length) return;
      row.innerHTML = "<span>常用推荐</span>" + top.map(item => {
        const href = escapeHtml(item.href);
        return `<a href="${href}" target="_blank" rel="noreferrer" data-visit="${href}">${escapeHtml(item.title)}</a>`;
      }).join("");
    },
    invalidate() { stale = true; },
    keyboardLinks() {
      // An offscreen result can be a placeholder. Keep it in logical keyboard order without
      // mounting the entire list just to open the first result or focus an adjacent card.
      return [...main.querySelectorAll("a.card[href], .card-slot")].filter(el =>
        !el.closest("[hidden]") && (!el.classList.contains("card-slot") || safeHref(slots[el.dataset.slot].item.href)));
    },
    linkFor(el) {
      if (!el?.classList.contains("card-slot")) return el;
      viewport.unobserve(el);
      const card = mount(el);
      viewport.observe(card);
      return card.querySelector("a.card[href]");
    },
    remember() {
      if (!state.q.trim()) positions.set(view(), { top: window.scrollY, shown: state.shown, limits: new Map(boardLimits), offsets: shelfOffsets() });
    },
    recall() { return !state.q.trim() && positions.get(view()); },
    restore() {
      if (state.q.trim()) return;
      const previous = this.recall();
      if (previous?.limits.size) {
        for (const [key, limit] of previous.limits) boardLimits.set(key, limit);
        render();
      }
      positionShelves(previous?.offsets);
      window.scrollTo({ top: previous?.top || 0, behavior: "instant" });
    },
    begin() {
      const currentView = view();
      const sameScope = previousView === currentView && folder === activeFolder() && query === state.q;
      previousView = currentView;
      offsets = sameScope ? shelfOffsets() : null;
      if (viewport) { viewport.disconnect(); paging.disconnect(); }
      if (!stale) {
        for (const card of main.querySelectorAll(".bookmark-item[data-slot]")) {
          const slot = slots[card.dataset.slot];
          if (slot) cache.set(slot.item, { ...slot, folder, query, card });
        }
      }
      stale = false;
      slots.length = 0;
      // The path shown on a card depends on search scope, even when the selected folder stays put.
      folder = activeFolder();
      query = state.q;
      this.collecting = true;
    },
    slot(item, fullPath) {
      const id = slots.push({ item, fullPath, custom: bookmarkCustom.get(item.href), pinned: pinnedUrls.includes(item.href) }) - 1;
      return `<div class="card-slot" data-slot="${id}"></div>`;
    },
    finish() {
      this.collecting = false;
      const virtual = viewport && slots.length > 96 && !categoryArrangementActive;
      for (const slot of main.querySelectorAll(".card-slot")) {
        const entry = slots[slot.dataset.slot];
        if (!virtual || cache.has(entry.item) || +slot.dataset.slot < PAGE) {
          const card = mount(slot);
          if (virtual) viewport.observe(card);
        } else {
          if (heights.has(entry.item)) slot.style.height = heights.get(entry.item);
          viewport.observe(slot);
        }
      }
      cache.clear();
      organizer.decorate();
      if (document.documentElement.dataset.layout === "shelves") {
        // The horizontal scroll end, not the bottom of each row, triggers the next page.
        for (const more of main.querySelectorAll(".collection-group > .board-more")) {
          more.parentElement.querySelector(".grid").append(more);
        }
        positionShelves(offsets);
      }
      const more = main.querySelector("#moreBtn");
      if (paging && more && !categoryArrangementActive) paging.observe(more);
      applyFlips();
    }
  };
}
