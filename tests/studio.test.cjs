const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function fixture() {
  const context = vm.createContext({ URL });
  for (const name of ["organizer", "appearance-art", "advanced", "navigation", "pinyin"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "../web/js", name + ".js"), "utf8"), context);
  }
  return context;
}

test("离线拼音支持全拼和首字母，保留混排字母", () => {
  const { pinyinSearch } = fixture();
  assert.equal(pinyinSearch("百度"), "baidu bd");
  assert.equal(pinyinSearch("开发"), "kaifa kf");
  assert.equal(pinyinSearch("ai工具"), "aigongju aigj");
});

test("相似书签忽略来源参数，不合并不同业务参数", () => {
  const { duplicateGroups } = fixture();
  const original = { href: "https://example.com/news?id=23" };
  const match = { href: "http://www.example.com/news/?utm_campaign=ad&id=23#read" };
  const other = { href: "https://example.com/news?id=24" };
  const groups = duplicateGroups([original, match, other, { ...original }]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].length, 3);
  assert.equal(groups[0][0], original);
  assert.equal(groups[0][1], match);
});

test("访问联想在暂停记录后停用，启用后只影响同级匹配", () => {
  const context = fixture();
  const data = { enabled: false, entries: [{ href: "a", count: 5 }, { href: "b", count: 1 }] };
  context.readVisits = () => data;
  assert.equal(context.historyScores().size, 0);
  data.enabled = true;
  const scores = context.historyScores();
  assert.ok(scores.get("a") > scores.get("b"));
  assert.ok(scores.get("a") < 1);
  context.readVisits = () => { throw Error("blocked"); };
  assert.equal(context.historyScores().size, 0);
});

test("高级外观保留零值，拒绝任意 CSS 和越界值，昼夜在 7 时和 19 时切换", () => {
  const { cleanAdvanced, daytimeSkin } = fixture();
  const options = cleanAdvanced({ radius: 0, power: true, opacity: 102, font: "__proto__", accent: "url(test)" });
  assert.deepEqual({ ...options }, { radius: 0, power: true });
  assert.deepEqual([6, 7, 18, 19].map(daytimeSkin), ["aurora", "snow", "snow", "aurora"]);
});

function advancedPage(value) {
  const context = fixture();
  const css = new Map();
  const root = { dataset: { skin: "aurora" }, style: { setProperty: (key, v) => css.set(key, v) } };
  const handlers = {};
  const ranges = Object.fromEntries(Object.keys(vm.runInContext("advancedRanges", context)).map(key => [key, {
    dataset: { field: key }, type: "range", nextElementSibling: {}, focus() { this.focused = true; },
    style: { setProperty: (name, v) => css.set(key + name, v) }
  }]));
  const field = ranges.radius;
  const radio = (field, value) => ({ dataset: { field }, type: "radio", value });
  const fonts = [radio("font", ""), radio("font", "mono")];
  const colors = [radio("accent", ""), radio("accent", "#38bdf8")];
  const power = { dataset: { field: "power" }, type: "checkbox" };
  const categories = [];
  const status = {};
  const reset = {};
  const element = () => ({
    dataset: {}, after() {}, append() {}, setAttribute() {},
    querySelector: () => element(),
    querySelectorAll: () => [...Object.values(ranges), ...fonts, ...colors, power],
    addEventListener(type, listener) { handlers[type] = listener; }
  });
  const fav = {};
  const stored = new Map([["bm-advanced", value], ["bm-skin", "paper"]]);
  Object.assign(context, {
    document: {
      documentElement: root, createElement: element, head: { appendChild: link => Object.assign(fav, link) },
      hasFocus: () => true, getElementById: id => ({ advancedReset: reset, advancedStatus: status })[id] || element(), addEventListener() {}
    },
    appearancePanel: element(), appearanceCategories: { append: child => categories.push(child) },
    appearanceChoices: { skin: { value: () => "paper" } },
    syncShortcutIcon: skin => { context.launcherSkin = skin; },
    bookmarkStorage: { getItem: key => stored.get(key) },
    readJson: key => JSON.parse(stored.get(key)), matchMedia: () => ({ matches: false }),
    setInterval() {}, Event: class {}, window: { addEventListener() {}, dispatchEvent() {} }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../web/js/bootstrap.js"), "utf8"), context);
  return { context, root, css, fav, field, ranges, handlers, status, categories, fonts, colors, power, reset };
}

test("自动昼夜启用和关闭时，启动图标跟随实际显示的主题", () => {
  const { context, root } = advancedPage("{}");
  context.initAdvanced();
  vm.runInContext("applyAdvanced({ dayNight: true }, false)", context);
  assert.equal(context.launcherSkin, root.dataset.skin);
  vm.runInContext("applyAdvanced({}, false)", context);
  assert.equal(context.launcherSkin, "paper");
});

test("高级设置排在外观方案之后，字体、强调色和开关随配置恢复和重置", () => {
  const app = fs.readFileSync(path.join(__dirname, "../web/js/app.js"), "utf8");
  assert.match(app, /initAppearancePresets\(\);\s*initAdvanced\(\);/);
  const { context, handlers, categories, fonts, colors, power, css, reset } = advancedPage(
    JSON.stringify({ accent: "#38BDF8", font: "mono", power: true, radius: 0 }));
  let saved;
  context.saveLibraryValue = (key, settings) => { saved = { ...settings }; };
  context.initAdvanced();
  assert.match(categories.at(-1).innerHTML, /<b>高级设置<\/b>/);
  assert.ok(fonts[1].checked && colors[1].checked && power.checked);
  assert.equal(css.get("radius--progress"), "0%");
  handlers.change({ type: "change", target: fonts[0] });
  assert.deepEqual(saved, { accent: "#38BDF8", power: true, radius: 0 });
  handlers.change({ type: "change", target: colors[0] });
  assert.deepEqual(saved, { power: true, radius: 0 });
  reset.onclick();
  assert.deepEqual(saved, {});
  assert.ok(fonts[0].checked && colors[0].checked && !power.checked);
  assert.equal(css.get("radius--progress"), "50%");
});

test("逐项恢复七个滑块只移除当前覆盖值，其他滑块、配色、字体和开关不变", () => {
  const values = { opacity: 68, blur: 0, radius: 36, gap: 0, shadow: 60, size: 24, weight: 300 };
  const others = { accent: "#123456", font: "mono", dayNight: true, minimal: true, power: true };
  const { context, root, css, ranges } = advancedPage(JSON.stringify({ ...values, ...others }));
  const writes = [];
  context.saveLibraryValue = (key, data) => writes.push([key, { ...data }]);
  context.initAdvanced();
  const definitions = vm.runInContext("advancedRanges", context);
  assert.equal(ranges.opacity.nextElementSibling.textContent, "68%");
  for (const [key, input] of Object.entries(ranges)) {
    const button = input.nextElementSibling;
    const [label, min, max, initial] = definitions[key];
    assert.equal(button.disabled, false);
    assert.ok(button.title.includes(label));
    button.onclick();
    delete values[key];
    assert.deepEqual(writes.shift(), ["bm-advanced", { ...values, ...others }]);
    assert.equal(button.disabled, true);
    assert.equal(button.textContent, "默认");
    assert.equal(input.value, initial);
    assert.equal(css.get(key + "--progress"), (initial - min) * 100 / (max - min) + "%");
    assert.equal(css.get("--user-" + key), "");
    assert.ok(!root.dataset.overrides.split(" ").includes(key));
    assert.equal(root.dataset.power, "on");
    assert.equal(root.dataset.skin, context.daytimeSkin());
    assert.ok(input.focused);
  }
  assert.equal(writes.length, 0);
});

test("数值等于滑块初始位置仍可恢复主题默认，重新加载后只保留其他设置", () => {
  const { context, field, handlers } = advancedPage('{"gap":0}');
  let saved;
  context.saveLibraryValue = (key, data) => { saved = JSON.stringify(data); };
  context.initAdvanced();
  assert.equal(field.nextElementSibling.disabled, true);
  field.valueAsNumber = 18;
  handlers.change({ type: "change", target: field });
  assert.equal(field.nextElementSibling.textContent, "18px");
  assert.equal(field.nextElementSibling.disabled, false);
  field.nextElementSibling.onclick();
  const reopened = advancedPage(saved);
  reopened.context.initAdvanced();
  assert.equal(reopened.root.dataset.overrides, "gap");
  assert.equal(reopened.field.nextElementSibling.disabled, true);
  assert.equal(reopened.ranges.gap.nextElementSibling.textContent, "0px");
});

test("单项恢复后新方案只保存剩余设置，应用旧方案仍能再次单独恢复", () => {
  const { context, ranges } = advancedPage('{"opacity":68,"gap":0}');
  context.saveLibraryValue = () => {};
  context.initAdvanced();
  const apply = value => {
    context.value = value;
    vm.runInContext("applyAdvanced(value, false)", context);
  };
  const snapshot = () => vm.runInContext("captureAppearanceSnapshot()", context);
  for (const file of ["config", "appearance-presets"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "../web/js/" + file + ".js"), "utf8"), context);
  }
  Object.assign(context, { appearanceDensity: { value: () => 100 }, trailScale: 1, skyScale: 1, skyCount: 1 });
  vm.runInContext(`for (const [key, choices] of Object.entries(APPEARANCE_PRESET_CHOICES)) {
    appearanceChoices[key] = { value: () => choices[0].id, followsSystem: () => false };
  }`, context);
  const before = snapshot();
  ranges.opacity.nextElementSibling.onclick();
  const after = snapshot();
  assert.deepEqual({ ...after.advanced }, { gap: 0 });
  ranges.gap.nextElementSibling.onclick();
  assert.ok(!Object.hasOwn(snapshot(), "advanced"));
  apply(before.advanced);
  assert.equal(ranges.opacity.nextElementSibling.textContent, "68%");
  assert.equal(ranges.opacity.nextElementSibling.disabled, false);
  ranges.opacity.nextElementSibling.onclick();
  assert.deepEqual(snapshot().advanced, after.advanced);
});

test("首屏恢复昼夜、极简、节能、卡片和字体，损坏的配置不影响基础主题", () => {
  const { root, css, fav, context } = advancedPage(JSON.stringify({
    dayNight: true, minimal: true, power: true, radius: 0, font: "mono", accent: "#123456", blur: 90
  }));
  assert.equal(root.dataset.skin, context.daytimeSkin());
  assert.equal(fav.href, "/__favicon?skin=" + root.dataset.skin);
  assert.match(root.dataset.overrides, /minimal/);
  assert.equal(root.dataset.power, "on");
  assert.equal(css.get("--user-radius"), "0px");
  assert.match(css.get("--user-font"), /monospace/);
  assert.equal(css.get("--skin-accent"), "#123456");
  assert.equal(css.get("--user-blur"), "");
  assert.equal(advancedPage("{").root.dataset.skin, "paper");
});

test("全部恢复失败在固定底栏提示，预览时保留，下一次保存成功后清除", () => {
  const html = fs.readFileSync(path.join(__dirname, "../web/index.html"), "utf8");
  assert.match(html, /<div class="appearance-note">\s*<span id="advancedStatus" role="status"/);
  const { context, reset, field, status, handlers } = advancedPage('{"radius":20}');
  context.initAdvanced();
  context.saveLibraryValue = () => { throw Error("quota"); };
  reset.onclick();
  assert.match(status.textContent, /未能保存/);
  assert.equal(status.title, "quota");
  field.valueAsNumber = 14;
  handlers.input({ type: "input", target: field });
  assert.match(status.textContent, /未能保存/);
  context.saveLibraryValue = () => {};
  handlers.change({ type: "change", target: field });
  assert.equal(status.textContent, "");
  assert.equal(status.title, "");
});

test("本机延迟写入失败时，底栏也会显示未保存提示", () => {
  const { context, reset, status } = advancedPage('{"opacity":68}');
  const listeners = {};
  context.window.addEventListener = (name, handler) => { listeners[name] = handler; };
  const state = { blocked: false, message: "正在保存配置到本机…" };
  context.bookmarkPreferences = { status: () => state };
  context.saveLibraryValue = () => {};
  context.initAdvanced();
  reset.onclick();
  listeners["bookmark-preferences-status"]();
  assert.equal(status.textContent, "");
  Object.assign(state, { blocked: true, message: "本机写入失败" });
  listeners["bookmark-preferences-status"]();
  assert.match(status.textContent, /未能保存/);
  assert.equal(status.title, state.message);
  vm.runInContext("applyAdvanced({radius: 12}, false)", context);
  assert.match(status.textContent, /未能保存/);
  assert.equal(status.title, state.message);
});

test("滑块拖动仅预览，提交才保存，写入失败仍完整应用高级样式", () => {
  const { context, handlers, css, root, field, status } = advancedPage("{}");
  const writes = [];
  context.saveLibraryValue = (key, settings) => writes.push([key, settings.radius]);
  context.initAdvanced();
  for (const value of [2, 10, 27]) {
    field.valueAsNumber = value;
    handlers.input({ type: "input", target: field });
    assert.equal(css.get("--user-radius"), value + "px");
  }
  assert.equal(writes.length, 0);
  handlers.change({ type: "change", target: field });
  assert.deepEqual(writes, [["bm-advanced", 27]]);
  context.saveLibraryValue = () => { throw Error("quota"); };
  assert.equal(vm.runInContext("applyAdvanced({ power: true, radius: 6 })", context), false);
  assert.equal(css.get("--user-radius"), "6px");
  assert.equal(root.dataset.power, "on");
  assert.match(status.textContent, /未能保存/);
});

function organizerPage(raw = null) {
  const context = fixture();
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      value: "", querySelectorAll: () => [], focus() {}, showModal() {}, setAttribute() {}, select() { this.selected = true; },
      addEventListener(type, fn) { this[type] = fn; }
    });
    return elements.get(id);
  }
  const dialog = element("dialog");
  Object.assign(context, {
    ITEMS: ["A", "B"].map(name => ({ href: name, path: name, title: name, search: name.toLowerCase(), tags: "" })),
    state: { folder: "A", searchLocal: true, q: "a", shown: 80 }, PAGE: 36,
    inFolder: item => item.path === context.state.folder, pinnedUrls: [], render() {},
    escapeHtml: text => text, bookmarkStorage: { getItem: key => key === "bm-organizer" ? raw : null, setItem() {} },
    readJson: () => null, saveLibraryValue() {},
    boardLimits: new Map([["A", 32]]), accordionCollapsed: new Set(["A"]), window: { scrollTo() {} },
    document: { body: { append() {}, classList: { remove() {} } }, createElement: () => dialog, getElementById: element }
  });
  context.initOrganizer();
  const click = (dataset, row) => {
    const button = { dataset, closest: () => row };
    return dialog.click({ target: { closest: () => button } });
  };
  return { context, element, click };
}

test("保存分类和切换隐藏不会重建其他行，隐藏当前分类时退出局部搜索", async () => {
  const { context, element, click } = organizerPage();
  await click({ tab: "1" });
  const rows = element("studioRows");
  rows.innerHTML = "其他行的未保存输入";
  const icon = { value: " A " }, color = { value: "#abcdef" };
  const row = { dataset: { index: "0" }, querySelector: key => key.includes("text") ? icon : color };
  await click({ do: "style" }, row);
  assert.equal(icon.value, "A");
  await click({ do: "folder" }, row);
  assert.equal(rows.innerHTML, "其他行的未保存输入");
  assert.deepEqual(context.state, { folder: "", searchLocal: false, q: "a", shown: 36 });
});

test("跨筛选保留选择，区分当前选择和实际批量操作总数", () => {
  const { element } = organizerPage();
  element("organizeOpen").click();
  const query = element("studioQuery");
  const all = element("selectAll");
  query.value = "a";
  query.oninput();
  all.onchange({ target: { checked: true } });
  query.value = "b";
  query.oninput();
  assert.equal(all.checked, false);
  assert.match(element("selectionCount").textContent, /当前已选 0 \/ 1.*筛选外已选 1/);
  query.value = "";
  query.oninput();
  assert.equal(all.indeterminate, true);
  query.value = "b";
  query.oninput();
  all.onchange({ target: { checked: true } });
  assert.match(element("selectionCount").textContent, /当前已选 1 \/ 1.*共操作 2 项/);
});

test("整理数据损坏时禁止覆盖，过滤空名称并保留合法空间", async () => {
  for (const raw of ["{", "null", "[]", '{"folders":null}', '{"styles":{" ":{"color":"#123456","icon":""}}}',
    '{"spaces":{"":["A"],"　":["B"],"正常":["A"]}}', '{"spaces":{"X":1}}']) {
    const { context, element, click } = organizerPage(raw);
    let writes = 0;
    context.saveLibraryValue = () => writes++;
    await click({ tab: "1" });
    await click({ do: "folder" }, { dataset: { index: "0" } });
    assert.match(element("studioStatus").textContent, /暂停修改/);
    assert.equal(writes, 0);
    assert.equal((element("spaceSwitch").innerHTML.match(/value=""/g) || []).length, 1);
    if (raw.includes("正常")) assert.match(element("spaceSwitch").innerHTML, /正常/);
  }
});

test("工作空间切换会清除旧分组折叠和已展开页数", () => {
  const { context, element } = organizerPage('{"spaces":{"测试":["A"]}}');
  element("spaceSwitch").value = "测试";
  element("spaceSwitch").change();
  assert.equal(context.boardLimits.size, 0);
  assert.equal(context.accordionCollapsed.size, 0);
});

test("剪贴板被拒绝时提供可手动复制的已选网址，改变选择时清除旧文本", async () => {
  const { context, element, click } = organizerPage();
  context.navigator = { clipboard: { writeText: async () => { throw Error("NotAllowed"); } } };
  element("organizeOpen").click();
  element("selectAll").onchange({ target: { checked: true } });
  await click({ do: "copy" });
  assert.equal(element("studioCopy").value, "A\nB");
  assert.ok(element("studioCopy").selected);
  assert.match(element("studioStatus").textContent, /手动复制/);
  await click({ do: "clear" });
  assert.ok(element("studioCopy").hidden);
  assert.equal(element("studioCopy").value, "");
});

test("分类图标插入折叠按钮内，保留第一张卡片的网站首字母", () => {
  const context = fixture();
  const letter = { textContent: "A" };
  const name = { querySelector: () => name.icon, prepend: icon => { name.icon = icon; } };
  const board = {
    dataset: { board: "工具" }, style: { setProperty() {} }, classList: { add() {} },
    matches: selector => selector === "[data-board]",
    querySelector: selector => ({ ".ico > span": letter, "h2 .accordion-name": name })[selector]
  };
  const element = () => ({ addEventListener() {}, setAttribute() {} });
  Object.assign(context, {
    ITEMS: [], escapeHtml: text => text, readJson: () => null,
    bookmarkStorage: { getItem: key => key === "bm-organizer" ? JSON.stringify({ styles: { 工具: { icon: "✿", color: "#123456" } } }) : null },
    document: { body: { append() {} }, createElement: element, getElementById: element, querySelectorAll: () => [board] }
  });
  context.initOrganizer();
  context.organizer.decorate();
  assert.equal(letter.textContent, "A");
  assert.equal(name.icon.textContent, "✿");
});

test("输入框和富文本编辑时保留 Option 数字和 K，普通页面仍响应快捷键", () => {
  const context = fixture();
  let keydown;
  const el = { setAttribute() {}, addEventListener() {}, querySelector: () => el };
  context.document = {
    body: { append() {} }, createElement: () => el, getElementById: () => el, querySelector: () => null,
    addEventListener: (type, fn) => { if (type === "keydown") keydown = fn; }
  };
  context.navigator = { platform: "MacIntel" };
  context.initLauncher();
  assert.match(el.innerHTML, /⌥ 1–9/);
  assert.match(el.textContent, /⌥ K/);
  const targets = [{ closest: () => el }, { isContentEditable: true }];
  for (const target of targets) {
    for (const code of ["Digit1", "KeyK"]) keydown({ altKey: true, code, target, preventDefault: assert.fail });
  }
  let shown = false;
  Object.assign(context, { appearanceMenu: { hidden: true }, ITEMS: [], pinnedUrls: [] });
  el.showModal = () => { shown = true; };
  keydown({ altKey: true, code: "KeyK", target: {}, preventDefault() {} });
  assert.ok(shown);
});

test("自动分页仅观察普通列表，横向书架滚到行尾才追加当前分组", () => {
  const context = fixture();
  const observed = [];
  const root = { dataset: { layout: "index" } };
  const group = { dataset: { boardMore: "工具" } };
  const ordinary = { id: "moreBtn" };
  let scroll, renders = 0;
  const main = {
    addEventListener(type, fn) { if (type === "scroll") scroll = fn; },
    querySelectorAll: selector => selector.includes("[data-board-more]") ? [group] : [],
    querySelector: selector => selector === "#moreBtn" && root.dataset.layout === "classic" ? ordinary : null
  };
  Object.assign(context, {
    initLauncher() {}, applyFlips() {}, organizer: { decorate() {} },
    document: { documentElement: root, getElementById: () => main, createElement: () => ({}) },
    IntersectionObserver: class { observe(el) { observed.push(el); } },
    boardLimits: new Map(), BOARD_PAGE: 8, categoryArrangementActive: false, searchTimer: 0,
    render: () => { renders++; }
  });
  context.initNavigation();
  for (const layout of ["index", "accordion", "text", "board", "waterfall", "shelves"]) {
    root.dataset.layout = layout;
    context.navigationTools.finish();
  }
  assert.deepEqual(observed, []);
  const grid = { matches: () => true, lastElementChild: group, scrollLeft: 0, scrollWidth: 900, clientWidth: 600 };
  for (const position of [0, 50, 300]) {
    grid.scrollLeft = position;
    scroll({ target: grid });
  }
  assert.equal(renders, 1);
  assert.equal(context.boardLimits.get("工具"), 16);
  root.dataset.layout = "classic";
  context.navigationTools.finish();
  assert.deepEqual(observed, [ordinary]);
});
