const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function fixture() {
  const context = vm.createContext({ URL });
  for (const name of ["organizer", "advanced", "navigation", "pinyin"]) {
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
  const field = { dataset: { field: "radius" }, type: "range", nextElementSibling: {} };
  const status = {};
  const element = () => ({
    dataset: {}, after() {}, append() {}, setAttribute() {},
    querySelector: selector => selector === "p" ? status : element(),
    querySelectorAll: () => [field],
    addEventListener(type, listener) { handlers[type] = listener; }
  });
  const fav = {};
  const stored = new Map([["bm-advanced", value], ["bm-skin", "paper"]]);
  Object.assign(context, {
    document: {
      documentElement: root, createElement: element, head: { appendChild: link => Object.assign(fav, link) },
      hasFocus: () => true, getElementById: element, addEventListener() {}
    },
    appearancePanel: element(), appearanceCategories: element(),
    appearanceChoices: { skin: { value: () => "paper" } },
    bookmarkStorage: { getItem: key => stored.get(key) },
    readJson: key => JSON.parse(stored.get(key)), matchMedia: () => ({ matches: false }),
    setInterval() {}, Event: class {}, window: { addEventListener() {}, dispatchEvent() {} }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../web/js/bootstrap.js"), "utf8"), context);
  return { context, root, css, fav, field, handlers, status };
}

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
    ITEMS: [], escapeHtml: text => text, bookmarkStorage: { getItem: () => null },
    readJson: key => key === "bm-organizer" ? { styles: { 工具: { icon: "✿", color: "#123456" } } } : null,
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
  context.initLauncher();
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
